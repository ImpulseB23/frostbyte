defmodule FrostbyteWeb.ChannelCase do
  @moduledoc """
  Test case for exercising Phoenix channels.

  Provides the `@endpoint` attribute and imports `Phoenix.ChannelTest` so
  tests can use `socket/3`, `subscribe_and_join/3`, `push/3`, and the
  `assert_reply`/`assert_push` helpers.
  """

  use ExUnit.CaseTemplate

  using do
    quote do
      import Phoenix.ChannelTest
      import FrostbyteWeb.ChannelCase

      @endpoint FrostbyteWeb.Endpoint
    end
  end

  setup _tags do
    :ok
  end
end
