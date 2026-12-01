package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.RentPaymentService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class RentPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<RentPaymentService> rentPaymentService;

    public RentPaymentCompletionHandler(ObjectProvider<RentPaymentService> rentPaymentService) {
        this.rentPaymentService = rentPaymentService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.RENT;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        rentPaymentService.getObject().completePayment(intent.getReferenceId());
    }

    @Override
    public void onFailed(PaymentIntent intent, String failureReason) {
        rentPaymentService.getObject().failPayment(intent.getReferenceId(), failureReason);
    }
}
