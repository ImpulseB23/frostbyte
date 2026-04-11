defmodule Frostbyte.Rooms.Room do
  @moduledoc """
  GenServer that owns a single room's state.

  Holds the authoritative `SessionState`, the member roster (with roles and
  channel pids), and the creator id. Reacts to commands from the room's
  channel processes via `GenServer.call/2`. Crashes are isolated per-room
  by `Frostbyte.Rooms.Supervisor`.

  Sends events to its members by direct message: each member's channel pid
  is monitored, and the channel handles `{:room_event, event_name, payload}`
  in `handle_info/2`.
  """

  use GenServer, restart: :temporary

  alias Frostbyte.Sync

  alias Frostbyte.Protocol.Messages.{
    Content,
    ContentChange,
    Peer,
    RoleChange,
    SessionState,
    StateChange,
    Welcome
  }

  defmodule Member do
    @moduledoc false
    @enforce_keys [:user_id, :user_name, :role, :channel_pid, :monitor_ref]
    defstruct [
      :user_id,
      :user_name,
      :role,
      :channel_pid,
      :monitor_ref,
      clock_offset_ms: 0
    ]

    @type t :: %__MODULE__{
            user_id: String.t(),
            user_name: String.t(),
            role: :controller | :viewer,
            channel_pid: pid(),
            monitor_ref: reference(),
            clock_offset_ms: integer()
          }
  end

  defstruct [:code, :session, :creator_id, members: %{}]

  @type t :: %__MODULE__{
          code: String.t(),
          session: SessionState.t(),
          creator_id: String.t() | nil,
          members: %{String.t() => Member.t()}
        }

  # ----- public API -----

  def start_link(opts) do
    code = Keyword.fetch!(opts, :code)
    GenServer.start_link(__MODULE__, opts, name: via(code))
  end

  @doc "Returns true if a room with the given code is currently alive."
  def alive?(code) do
    case Registry.lookup(Frostbyte.Rooms.Registry, code) do
      [{_pid, _}] -> true
      [] -> false
    end
  end

  def join(code, user_name, channel_pid, client_time_ms) do
    GenServer.call(via(code), {:join, user_name, channel_pid, client_time_ms})
  end

  def leave(code, user_id) do
    GenServer.call(via(code), {:leave, user_id})
  end

  def change_state(code, user_id, %StateChange{} = change) do
    GenServer.call(via(code), {:change_state, user_id, change})
  end

  def set_role(code, caller_id, target_id, role) when role in [:controller, :viewer] do
    GenServer.call(via(code), {:set_role, caller_id, target_id, role})
  end

  def set_content(code, caller_id, %Content{} = content) do
    GenServer.call(via(code), {:set_content, caller_id, content})
  end

  def update_clock_offset(code, user_id, offset_ms) when is_integer(offset_ms) do
    GenServer.cast(via(code), {:update_clock_offset, user_id, offset_ms})
  end

  def server_time_for(code) do
    GenServer.call(via(code), :server_time)
  end

  defp via(code), do: {:via, Registry, {Frostbyte.Rooms.Registry, code}}

  # ----- callbacks -----

  @impl true
  def init(opts) do
    code = Keyword.fetch!(opts, :code)
    state = %__MODULE__{code: code, session: Sync.new_session(now_ms())}
    {:ok, state}
  end

  @impl true
  def handle_call({:join, user_name, channel_pid, client_time_ms}, _from, state) do
    user_id = generate_user_id(state.members)
    role = if map_size(state.members) == 0, do: :controller, else: :viewer
    ref = Process.monitor(channel_pid)
    now = now_ms()

    member = %Member{
      user_id: user_id,
      user_name: user_name,
      role: role,
      channel_pid: channel_pid,
      monitor_ref: ref,
      clock_offset_ms: now - client_time_ms
    }

    new_state = %{
      state
      | members: Map.put(state.members, user_id, member),
        creator_id: state.creator_id || user_id
    }

    welcome = %Welcome{
      user_id: user_id,
      role: role,
      server_time_ms: now,
      session: new_state.session,
      peers: peers(new_state)
    }

    notify_peers_joined(new_state, member, except: user_id)

    {:reply, {:ok, welcome}, new_state}
  end

  def handle_call({:leave, user_id}, _from, state) do
    case Map.fetch(state.members, user_id) do
      {:ok, member} ->
        Process.demonitor(member.monitor_ref, [:flush])
        new_state = remove_member(state, user_id)
        notify_peers_left(new_state, user_id)
        maybe_stop(new_state)
        {:reply, :ok, new_state}

      :error ->
        {:reply, :ok, state}
    end
  end

  def handle_call({:change_state, user_id, %StateChange{} = change}, _from, state) do
    with {:ok, %Member{role: :controller} = member} <- fetch_member(state, user_id),
         intended <- change.client_time_ms + member.clock_offset_ms,
         false <- Sync.stale?(state.session, intended) do
      new_session = Sync.apply_state_change(state.session, change, intended)
      now = now_ms()
      broadcast = Sync.build_broadcast(new_session, change.action, now)
      new_state = %{state | session: new_session}
      notify_all(new_state, "state_broadcast", encode(broadcast))
      {:reply, :ok, new_state}
    else
      {:ok, %Member{}} -> {:reply, {:error, :not_controller}, state}
      true -> {:reply, {:error, :stale_action}, state}
      :error -> {:reply, {:error, :unknown_user}, state}
    end
  end

  def handle_call({:set_role, caller_id, target_id, role}, _from, state) do
    with {:ok, %Member{role: :controller}} <- fetch_member(state, caller_id),
         {:ok, target} <- fetch_member(state, target_id) do
      updated = %{target | role: role}
      new_state = %{state | members: Map.put(state.members, target_id, updated)}
      notify_all(new_state, "role_change", encode(%RoleChange{user_id: target_id, role: role}))
      {:reply, :ok, new_state}
    else
      {:ok, %Member{}} -> {:reply, {:error, :not_controller}, state}
      :error -> {:reply, {:error, :unknown_user}, state}
    end
  end

  def handle_call({:set_content, caller_id, %Content{} = content}, _from, state) do
    case fetch_member(state, caller_id) do
      {:ok, %Member{role: :controller}} ->
        new_session = Sync.set_content(state.session, content, now_ms())
        new_state = %{state | session: new_session}

        notify_all(
          new_state,
          "content_change",
          encode(%ContentChange{platform: content.platform, id: content.id})
        )

        {:reply, :ok, new_state}

      {:ok, %Member{}} ->
        {:reply, {:error, :not_controller}, state}

      :error ->
        {:reply, {:error, :unknown_user}, state}
    end
  end

  def handle_call(:server_time, _from, state) do
    {:reply, now_ms(), state}
  end

  @impl true
  def handle_cast({:update_clock_offset, user_id, offset_ms}, state) do
    case fetch_member(state, user_id) do
      {:ok, member} ->
        updated = %{member | clock_offset_ms: offset_ms}
        {:noreply, %{state | members: Map.put(state.members, user_id, updated)}}

      :error ->
        {:noreply, state}
    end
  end

  @impl true
  def handle_info({:DOWN, ref, :process, pid, _reason}, state) do
    case Enum.find(state.members, fn {_id, m} -> m.monitor_ref == ref and m.channel_pid == pid end) do
      {user_id, _member} ->
        new_state = remove_member(state, user_id)
        notify_peers_left(new_state, user_id)
        maybe_stop(new_state)
        {:noreply, new_state}

      nil ->
        {:noreply, state}
    end
  end

  def handle_info(:shutdown_empty, state) do
    if map_size(state.members) == 0 do
      {:stop, :normal, state}
    else
      {:noreply, state}
    end
  end

  # ----- helpers -----

  defp fetch_member(state, user_id), do: Map.fetch(state.members, user_id)

  defp peers(state) do
    state.members
    |> Map.values()
    |> Enum.map(fn m -> %Peer{user_id: m.user_id, user_name: m.user_name, role: m.role} end)
  end

  defp remove_member(state, user_id) do
    %{state | members: Map.delete(state.members, user_id)}
  end

  defp notify_all(state, event, payload) do
    for {_id, %Member{channel_pid: pid}} <- state.members do
      send(pid, {:room_event, event, payload})
    end

    :ok
  end

  defp notify_peers_joined(state, %Member{} = member, except: user_id) do
    payload = %{
      "user_id" => member.user_id,
      "user_name" => member.user_name,
      "role" => Atom.to_string(member.role)
    }

    for {id, %Member{channel_pid: pid}} <- state.members, id != user_id do
      send(pid, {:room_event, "peer_joined", payload})
    end

    :ok
  end

  defp notify_peers_left(state, user_id) do
    for {_id, %Member{channel_pid: pid}} <- state.members do
      send(pid, {:room_event, "peer_left", %{"user_id" => user_id}})
    end

    :ok
  end

  defp maybe_stop(state) do
    if map_size(state.members) == 0 do
      send(self(), :shutdown_empty)
    end
  end

  defp encode(struct), do: Frostbyte.Protocol.encode(struct)

  defp now_ms, do: System.system_time(:millisecond)

  defp generate_user_id(members) do
    id = "u_" <> (:crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower))
    if Map.has_key?(members, id), do: generate_user_id(members), else: id
  end
end
