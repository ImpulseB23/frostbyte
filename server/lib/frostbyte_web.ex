defmodule FrostbyteWeb do
  @moduledoc """
  Web layer: HTTP/WebSocket endpoint, router, channels, controllers.

  Translates transport-level concerns into calls against the domain
  boundaries (`Frostbyte.Rooms`, `Frostbyte.Protocol`).

  This can be used in your application as:

      use FrostbyteWeb, :controller
      use FrostbyteWeb, :channel
  """
  use Boundary, deps: [Frostbyte.Rooms, Frostbyte.Protocol], exports: [Endpoint]

  def static_paths, do: ~w(assets fonts images favicon.ico robots.txt)

  def router do
    quote do
      use Phoenix.Router, helpers: false

      # Import common connection and controller functions to use in pipelines
      import Plug.Conn
      import Phoenix.Controller
    end
  end

  def channel do
    quote do
      use Phoenix.Channel
    end
  end

  def controller do
    quote do
      use Phoenix.Controller, formats: [:html, :json]

      import Plug.Conn

      unquote(verified_routes())
    end
  end

  def verified_routes do
    quote do
      use Phoenix.VerifiedRoutes,
        endpoint: FrostbyteWeb.Endpoint,
        router: FrostbyteWeb.Router,
        statics: FrostbyteWeb.static_paths()
    end
  end

  @doc """
  When used, dispatch to the appropriate controller/live_view/etc.
  """
  defmacro __using__(which) when is_atom(which) do
    apply(__MODULE__, which, [])
  end
end
