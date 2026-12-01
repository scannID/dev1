package com.scanny.payment.handler;

import com.scanny.entity.PaymentIntent;
import com.scanny.payment.PaymentCompletionHandler;
import com.scanny.payment.PaymentContext;
import com.scanny.service.TableService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class OrderSplitPaymentCompletionHandler implements PaymentCompletionHandler {

    private final ObjectProvider<TableService> tableService;

    public OrderSplitPaymentCompletionHandler(ObjectProvider<TableService> tableService) {
        this.tableService = tableService;
    }

    @Override
    public PaymentContext context() {
        return PaymentContext.ORDER_SPLIT;
    }

    @Override
    public void onPaid(PaymentIntent intent) {
        tableService.getObject().confirmSplitFromGateway(intent.getReferenceId());
    }
}
