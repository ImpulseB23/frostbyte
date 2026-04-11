defmodule FrostbyteWeb.RoomChannel do
  use FrostbyteWeb, :channel

  @impl true
  def join("room:" <> _room_code, _payload, socket) do
    {:ok, socket}
  end

  @impl true
  def handle_in("ping", payload, socket) do
    {:reply, {:ok, payload}, socket}
  end
end
