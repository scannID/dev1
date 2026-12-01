package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.model.enums.PaymentStatus;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.OrderService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class OrderPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<OrderService> orderService;

    public OrderPaymentCompletionHandler(ObjectProvider<OrderService> orderService) {
        this.orderService = orderService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.ORDER;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        orderService.getObject().confirmPaymentFromGateway(intent.getReferenceId(), PaymentStatus.Paid);
    }
}
