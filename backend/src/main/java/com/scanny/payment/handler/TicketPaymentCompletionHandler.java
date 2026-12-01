package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.TicketPurchaseService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

/** Kept thin — ticketing internals are intentionally not being refactored right now. */
@Component
public class TicketPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<TicketPurchaseService> ticketPurchaseService;

    public TicketPaymentCompletionHandler(ObjectProvider<TicketPurchaseService> ticketPurchaseService) {
        this.ticketPurchaseService = ticketPurchaseService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.TICKET;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        ticketPurchaseService.getObject().confirmPurchaseFromPayment(
                intent.getReferenceId(),
                intent.getId());
    }
}
