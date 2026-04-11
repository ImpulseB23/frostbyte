defmodule Frostbyte.Rooms.Supervisor do
  @moduledoc """
  `DynamicSupervisor` that owns Room GenServers. Each room is supervised
  independently so a crash in one cannot affect other rooms.
  """

  use DynamicSupervisor

  def start_link(opts) do
    DynamicSupervisor.start_link(__MODULE__, opts, name: __MODULE__)
  end

  @impl true
  def init(_opts) do
    DynamicSupervisor.init(strategy: :one_for_one)
  end

  def start_room(code) do
    DynamicSupervisor.start_child(__MODULE__, {Frostbyte.Rooms.Room, code: code})
  end
end
