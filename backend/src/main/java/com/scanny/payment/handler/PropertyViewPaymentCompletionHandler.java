package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.PropertyViewPaymentService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class PropertyViewPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<PropertyViewPaymentService> propertyViewPaymentService;

    public PropertyViewPaymentCompletionHandler(
            ObjectProvider<PropertyViewPaymentService> propertyViewPaymentService) {
        this.propertyViewPaymentService = propertyViewPaymentService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.PROPERTY_VIEW;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        propertyViewPaymentService.getObject().completePayment(intent.getReferenceId());
    }

    @Override
    public void onFailed(PaymentIntent intent, String failureReason) {
        propertyViewPaymentService.getObject().failPayment(intent.getReferenceId(), failureReason);
    }
}
