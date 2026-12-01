package com.scanny.payment;

import com.scanny.entity.PaymentIntent;

/**
 * Domain side-effects after a payment intent reaches a terminal state.
 * Keeps {@code PaymentIntentService} free of circular {@code @Lazy} domain deps.
 */
public interface PaymentCompletionHandler {

    PaymentContext context();

    void onPaid(PaymentIntent intent);

    default void onFailed(PaymentIntent intent, String failureReason) {
        // optional
    }
}
