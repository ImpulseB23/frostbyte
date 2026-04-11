defmodule FrostbyteWeb.RoomChannel do
  @moduledoc """
  Phoenix channel for a single room. Translates wire-protocol events into
  calls against `Frostbyte.Rooms` and forwards room events to the client.

  Topic format: `room:<room_code>`. Each connection joins exactly one room.
  Outbound events from the Room GenServer arrive here as
  `{:room_event, event, payload}` messages and are pushed straight to the
  client without re-encoding (the Room already encoded them).
  """

  use FrostbyteWeb, :channel

  require Logger

  alias Frostbyte.{Protocol, Rooms}
  alias Frostbyte.Protocol.Messages.{Content, Error, TimeSyncReply}

  @impl true
  def join("room:" <> room_code, payload, socket) do
    with {:ok, hello} <- Protocol.parse_hello(payload),
         {:ok, welcome} <-
           Rooms.join(room_code, hello.user_name, self(), hello.client_time_ms) do
      socket =
        socket
        |> assign(:room_code, room_code)
        |> assign(:user_id, welcome.user_id)

      Logger.info(
        "room join: code=#{room_code} user=#{welcome.user_id} name=#{hello.user_name} role=#{welcome.role} peers=#{length(welcome.peers)}"
      )

      {:ok, Protocol.encode(welcome), socket}
    else
      {:error, code} ->
        Logger.warning("room join rejected: code=#{room_code} reason=#{code}")
        {:error, encode_error(code, message_for(code))}
    end
  end

  def join(topic, _payload, _socket) do
    Logger.warning("room join bad topic: #{inspect(topic)}")
    {:error, encode_error(:bad_payload, "topic must be room:<code>")}
  end

  @impl true
  def handle_in("time_sync", payload, socket) do
    case Protocol.parse_time_sync(payload) do
      {:ok, ts} ->
        server_time = System.system_time(:millisecond)
        offset = server_time - ts.client_time_ms

        Rooms.update_clock_offset(
          socket.assigns.room_code,
          socket.assigns.user_id,
          offset
        )

        reply = %TimeSyncReply{client_time_ms: ts.client_time_ms, server_time_ms: server_time}
        {:reply, {:ok, Protocol.encode(reply)}, socket}

      {:error, code} ->
        {:reply, {:error, encode_error(code, message_for(code))}, socket}
    end
  end

  def handle_in("state_change", payload, socket) do
    with {:ok, change} <- Protocol.parse_state_change(payload),
         :ok <-
           Rooms.change_state(
             socket.assigns.room_code,
             socket.assigns.user_id,
             change
           ) do
      Logger.info(
        "state_change: room=#{socket.assigns.room_code} user=#{socket.assigns.user_id} action=#{change.action} pos=#{change.position_ms}"
      )

      {:reply, :ok, socket}
    else
      {:error, code} ->
        Logger.warning(
          "state_change rejected: room=#{socket.assigns.room_code} user=#{socket.assigns.user_id} reason=#{code}"
        )

        {:reply, {:error, encode_error(code, message_for(code))}, socket}
    end
  end

  def handle_in("set_role", payload, socket) do
    with {:ok, sr} <- Protocol.parse_set_role(payload),
         :ok <-
           Rooms.set_role(
             socket.assigns.room_code,
             socket.assigns.user_id,
             sr.user_id,
             sr.role
           ) do
      {:reply, :ok, socket}
    else
      {:error, code} ->
        {:reply, {:error, encode_error(code, message_for(code))}, socket}
    end
  end

  def handle_in("set_content", payload, socket) do
    with {:ok, sc} <- Protocol.parse_set_content(payload),
         :ok <-
           Rooms.set_content(
             socket.assigns.room_code,
             socket.assigns.user_id,
             %Content{platform: sc.platform, id: sc.id}
           ) do
      {:reply, :ok, socket}
    else
      {:error, code} ->
        {:reply, {:error, encode_error(code, message_for(code))}, socket}
    end
  end

  def handle_in(event, _payload, socket) do
    {:reply, {:error, encode_error(:unknown_event, "no handler for event: #{event}")}, socket}
  end

  @impl true
  def handle_info({:room_event, event, payload}, socket) do
    push(socket, event, payload)
    {:noreply, socket}
  end

  @impl true
  def terminate(reason, socket) do
    case socket.assigns do
      %{room_code: code, user_id: user_id} ->
        Logger.info("room leave: code=#{code} user=#{user_id} reason=#{inspect(reason)}")
        Rooms.leave(code, user_id)

      _ ->
        :ok
    end

    :ok
  end

  defp encode_error(code, message) do
    Protocol.encode(%Error{code: code, message: message})
  end

  defp message_for(:bad_payload), do: "payload failed schema validation"
  defp message_for(:not_controller), do: "only controllers can perform this action"
  defp message_for(:stale_action), do: "action is older than the current session state"
  defp message_for(:unknown_user), do: "user not found in room"
  defp message_for(:unknown_event), do: "no handler for this event"
  defp message_for(other), do: Atom.to_string(other)
end
