---
description: Which service may call which — a core-server service calls one microservice; commerce-service orchestrates the rest; each microservice owns its own config and secrets
paths:
  - "apps/core-server/src/**/*.ts"
  - "apps/microservices/**/*.ts"
---

# Service Boundaries

## A core-server service calls exactly one microservice

- Every service in core-server sends NATS requests to ONE microservice only. A `commerce-gateway` service calls only
  commerce-service; a `logistics-gateway` service calls only logistics-service; a `payments-gateway` service calls only
  payments-service.
- When a request needs a second microservice (an order booking a courier, an order refunding a payment, a checkout
  opening a payment intent), core sends ONE call to commerce-service, and commerce-service calls the other
  microservice and returns the combined answer. Core never stitches two microservices together.
- Core reads only the data core owns (organizations, legal entities, sites, apps, users, roles) and sends what the
  microservice needs inside that one call — e.g. the site's pickup address with an order's shipping request.
- Work that is not a microservice call stays in core: an HTTP fetch of a courier's label file, resizing a PDF, a
  cache in front of a microservice.

```
WRONG — core stitches commerce and logistics together
core OrderShipmentsGatewayService ──► commerce site.orders.findById
                                  ──► logistics logistics.shipments.create
                                  ──► commerce site.orders.updateStatus

CORRECT — core makes one call; commerce orchestrates
core OrderShipmentsGatewayService ──► commerce site.orders.shipments.create ──► logistics logistics.shipments.create
```

## Each microservice owns its configuration and secrets

- Courier accounts and their site assignments live in logistics-service, encrypted with logistics-service's own key.
  Payment gateway configs, payout accounts and payout channels belong in payments-service.
- Callers pass ids (`accountId`, `configId`), never decrypted credentials. The owning service loads and decrypts them
  for its own provider call.

## Events are consumed by the service that reacts to them

- The microservice whose data changes in reaction to an event consumes the event itself (commerce consumes
  logistics' shipment status changes and moves its orders). Core does not bridge events between microservices.

## Microservice-to-microservice calls

- Use api-sdk's `NatsClientModule.forMicroservice` / `NatsMicroserviceClientService` and forward the caller's context
  headers (organization, and the site or legal entity when the callee's RLS needs them).
- Only commerce-service calls other microservices. logistics-service and payments-service never call commerce or each
  other; they publish events instead.

## Still being moved (do not copy these patterns)

- `payments-gateway/intents` `PaymentIntentsGatewayService`, the payment calls in `commerce-gateway/site-api/orders`
  `OrdersGatewayService`, `payments-gateway/events` `CheckoutPaymentHandlerService` and `PaymentJobsService` still call
  commerce and payments together, and payment gateway configs still live in core. They move in the payments slice.
