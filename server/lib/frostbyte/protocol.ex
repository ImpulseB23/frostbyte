defmodule Frostbyte.Protocol do
  @moduledoc """
  Wire protocol for client/server sync messages.

  Pure encoding and decoding. No side effects, no state, no IO.
  See docs/protocol.md for the full v1 spec.
  """
  use Boundary, top_level?: true, deps: []
end
