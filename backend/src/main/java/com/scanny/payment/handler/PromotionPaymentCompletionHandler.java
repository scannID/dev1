package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.PromotionService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class PromotionPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<PromotionService> promotionService;

    public PromotionPaymentCompletionHandler(ObjectProvider<PromotionService> promotionService) {
        this.promotionService = promotionService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.EVENT_PROMOTION;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        // Promotion activation keys off the payment intent id (not referenceId).
        promotionService.getObject().handlePaymentPaid(intent.getId());
    }
}
