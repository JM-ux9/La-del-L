import strawberry
from strawberry.schema.config import StrawberryConfig
from resolvers.producto import ProductoQueries, ProductoMutations
from resolvers.categoria import CategoriaQueries
from resolvers.pedido import PedidoQueries, PedidoMutations
from resolvers.usuario import UsuarioMutations, UsuarioQueries
from resolvers.dashboard import DashboardQueries
from resolvers.subscriptions import PedidoSubscriptions
from resolvers.facturas import FacturaMutation, FacturaQueries

@strawberry.type
class Query(ProductoQueries, CategoriaQueries, PedidoQueries, DashboardQueries, UsuarioQueries, FacturaQueries):
    pass


@strawberry.type
class Mutation(ProductoMutations, PedidoMutations, UsuarioMutations, FacturaMutation):
    pass

@strawberry.type
class Subscription(PedidoSubscriptions):
    pass

schema = strawberry.Schema(
    query=Query,
    mutation=Mutation,
    subscription=Subscription,
    config=StrawberryConfig(auto_camel_case=True),
)