defmodule Frostbyte.Rooms do
  @moduledoc """
  Public API for room lifecycle and per-room actions.

  Wraps the per-room `GenServer` in `Frostbyte.Rooms.Room`. Each room is
  supervised by `Frostbyte.Rooms.Supervisor` (a `DynamicSupervisor`) and
  named in `Frostbyte.Rooms.Registry` by its 6-char code.

  Rooms are created lazily: the first `join/4` for a given code starts the
  Room process. The first member of a fresh room becomes the controller.
  When the last member leaves, the Room shuts down and the code is freed.
  """

  use Boundary, top_level?: true, deps: [Frostbyte.Sync, Frostbyte.Protocol]

  alias Frostbyte.Protocol.Messages.{Content, StateChange}
  alias Frostbyte.Rooms.{Room, Supervisor}

  @doc """
  Join a room by code. Starts the room if it does not yet exist.

  Returns the welcome envelope on success, including the assigned user_id
  and the current session state.
  """
  def join(code, user_name, channel_pid, client_time_ms)
      when is_binary(code) and is_binary(user_name) and is_pid(channel_pid) and
             is_integer(client_time_ms) do
    with :ok <- ensure_room(code) do
      Room.join(code, user_name, channel_pid, client_time_ms)
    end
  end

  @doc "Remove a user from a room. Idempotent."
  def leave(code, user_id) when is_binary(code) and is_binary(user_id) do
    if Room.alive?(code) do
      Room.leave(code, user_id)
    else
      :ok
    end
  end

  @doc """
  Apply a controller's state change. Returns `:ok` if applied and broadcast,
  or `{:error, code}` if rejected.
  """
  def change_state(code, user_id, %StateChange{} = change) do
    Room.change_state(code, user_id, change)
  end

  @doc "Grant or revoke controller role on another user."
  def set_role(code, caller_id, target_id, role) when role in [:controller, :viewer] do
    Room.set_role(code, caller_id, target_id, role)
  end

  @doc "Switch the room to new content. Resets position to 0 and pauses."
  def set_content(code, caller_id, %Content{} = content) do
    Room.set_content(code, caller_id, content)
  end

  @doc "Update a member's measured clock offset (server_time - client_time)."
  def update_clock_offset(code, user_id, offset_ms) do
    Room.update_clock_offset(code, user_id, offset_ms)
  end

  defp ensure_room(code) do
    case Supervisor.start_room(code) do
      {:ok, _pid} -> :ok
      {:error, {:already_started, _pid}} -> :ok
      {:error, reason} -> {:error, reason}
    end
  end
end
