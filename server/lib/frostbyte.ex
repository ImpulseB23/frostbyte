defmodule Frostbyte do
  @moduledoc """
  Root namespace. Sub-contexts (Rooms, Sync, Protocol) are declared as
  independent boundaries and enforce their own dependency rules.
  """
  use Boundary, deps: [], exports: []
end
