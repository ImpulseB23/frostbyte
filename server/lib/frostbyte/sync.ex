defmodule Frostbyte.Sync do
  @moduledoc """
  Sync algorithm: session clock, drift correction, event scheduling.

  Pure functional core. No processes, no IO. Takes state in, returns state out.
  Consumed by `Frostbyte.Rooms` which wraps it in a GenServer.

  See docs/sync-algorithm.md for the design.
  """
  use Boundary, top_level?: true, deps: [Frostbyte.Protocol]
end
