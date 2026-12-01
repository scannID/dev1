import { MetricsCard } from '../MetricsCard'
import type { Business, Order } from '../api/types'
import { QrPanel } from './QrPanel'

export function OverviewPage({
  business,
  orders,
}: {
  business: Business
  orders: Order[]
}) {
  const openOrders = orders.filter(
    (order) => order.status !== 'Completed' && order.status !== 'Cancelled',
  ).length
  const menuItems = (business.items ?? []).filter((item) => item.available).length
  const totalItems = (business.items ?? []).length

  return (
    <div className="account-layout">
      <MetricsCard business={business} />

      <section className="account-summary">
        <QrPanel business={business} />

        <div className="link-map">
          <h3>At a glance</h3>
          <div>
            <span>Customer menu</span>
            <strong>Make QR code Visible To Clients</strong>
          </div>
          <div>
            <span>Open orders</span>
            <strong>
              {openOrders === 0
                ? 'None right now'
                : openOrders === 1
                  ? '1 order waiting'
                  : `${openOrders} orders waiting`}
            </strong>
          </div>
          <div>
            <span>Menu items</span>
            <strong>
              {totalItems === 0
                ? 'No items yet — add some in Catalog'
                : `${menuItems} available · ${totalItems} total`}
            </strong>
          </div>
          <div>
            <span>Business</span>
            <strong>
              {business.name}
              {business.type ? ` · ${business.type}` : ''}
            </strong>
          </div>
        </div>
      </section>
    </div>
  )
}


