defmodule Frostbyte.Rooms do
  @moduledoc """
  Room lifecycle: creation, membership, join/leave, controller permissions.

  Wraps the pure `Frostbyte.Sync` core in a GenServer per room. Each room is
  an independent process supervised under a DynamicSupervisor so that a crash
  in one room does not affect others.
  """
  use Boundary, top_level?: true, deps: [Frostbyte.Sync, Frostbyte.Protocol]
end
