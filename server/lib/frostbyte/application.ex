defmodule Frostbyte.Application do
  @moduledoc false

  use Boundary,
    top_level?: true,
    deps: [Frostbyte, Frostbyte.Rooms, Frostbyte.Sync, Frostbyte.Protocol, FrostbyteWeb]

  use Application

  @impl true
  def start(_type, _args) do
    children = [
      FrostbyteWeb.Telemetry,
      {DNSCluster, query: Application.get_env(:frostbyte, :dns_cluster_query) || :ignore},
      {Phoenix.PubSub, name: Frostbyte.PubSub},
      # Start a worker by calling: Frostbyte.Worker.start_link(arg)
      # {Frostbyte.Worker, arg},
      # Start to serve requests, typically the last entry
      FrostbyteWeb.Endpoint
    ]

    # See https://hexdocs.pm/elixir/Supervisor.html
    # for other strategies and supported options
    opts = [strategy: :one_for_one, name: Frostbyte.Supervisor]
    Supervisor.start_link(children, opts)
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    FrostbyteWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
