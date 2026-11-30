package com.scanny.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.scanny.repository.BusinessRepository;
import com.scanny.repository.DeviceTransactionRepository;
import com.scanny.repository.OrderRepository;
import com.scanny.repository.PropertyViewPaymentRepository;
import com.scanny.repository.QrScanAuditRepository;
import com.scanny.repository.QrScanEventRepository;
import com.scanny.repository.QuickPaymentCodeRepository;
import com.scanny.repository.QuickPaymentTransactionRepository;
import com.scanny.repository.RegisteredDeviceRepository;
import com.scanny.repository.RentPaymentRepository;
import com.scanny.repository.RentPropertyRepository;
import com.scanny.repository.TicketRepository;
import com.scanny.repository.TicketScanRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AdminAnalyticsServiceTest {

    @Mock private TicketRepository ticketRepository;
    @Mock private TicketScanRepository ticketScanRepository;
    @Mock private QuickPaymentCodeRepository quickPaymentCodeRepository;
    @Mock private QuickPaymentTransactionRepository quickPaymentTransactionRepository;
    @Mock private RegisteredDeviceRepository registeredDeviceRepository;
    @Mock private DeviceTransactionRepository deviceTransactionRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private QrScanEventRepository qrScanEventRepository;
    @Mock private BusinessRepository businessRepository;
    @Mock private QrScanAuditRepository qrScanAuditRepository;
    @Mock private PropertyViewPaymentRepository propertyViewPaymentRepository;
    @Mock private RentPaymentRepository rentPaymentRepository;
    @Mock private RentPropertyRepository rentPropertyRepository;

    private AdminAnalyticsService service;

    @BeforeEach
    void setUp() {
        service = new AdminAnalyticsService(
                ticketRepository,
                ticketScanRepository,
                quickPaymentCodeRepository,
                quickPaymentTransactionRepository,
                registeredDeviceRepository,
                deviceTransactionRepository,
                orderRepository,
                qrScanEventRepository,
                businessRepository,
                qrScanAuditRepository,
                propertyViewPaymentRepository,
                rentPaymentRepository,
                rentPropertyRepository
        );
    }

    @Test
    void propertyGateScans_usesQrAuditTokenTypesBeforePaymentFallback() {
        Instant now = Instant.now();
        when(qrScanAuditRepository.findScanFingerprintsByTokenTypesAfter(any(), any()))
                .thenReturn(List.of(
                        new Object[]{"h1", "1.1.1.1", now.minusSeconds(120)},
                        new Object[]{"h2", "1.1.1.2", now.minusSeconds(60)}
                ));
        when(propertyViewPaymentRepository.findCompletedPaidAtsAfter(any()))
                .thenReturn(List.of(now.minusSeconds(30)));

        var series = service.getPropertyGateScans("hourly");

        int totalScans = series.scans().stream().mapToInt(Integer::intValue).sum();
        int totalConversions = series.orders().stream().mapToInt(Integer::intValue).sum();
        assertThat(series.range()).isEqualTo("hourly");
        assertThat(totalScans).isEqualTo(2);
        assertThat(totalConversions).isEqualTo(1);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> tokenTypesCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(qrScanAuditRepository).findScanFingerprintsByTokenTypesAfter(tokenTypesCaptor.capture(), any());
        assertThat(tokenTypesCaptor.getValue()).contains("PROPERTY_GATE", "PROPERTY_VIEW");
        verify(propertyViewPaymentRepository, never()).findCreatedAtsAfter(any());
    }

    @Test
    void propertyGateScans_fallsBackToPaymentCreatedAtsWhenNoAuditRows() {
        Instant now = Instant.now();
        when(qrScanAuditRepository.findScanFingerprintsByTokenTypesAfter(any(), any()))
                .thenReturn(List.of());
        when(propertyViewPaymentRepository.findCreatedAtsAfter(any()))
                .thenReturn(List.of(now.minusSeconds(45)));
        when(propertyViewPaymentRepository.findCompletedPaidAtsAfter(any()))
                .thenReturn(List.of());

        var series = service.getPropertyGateScans("hourly");

        int totalScans = series.scans().stream().mapToInt(Integer::intValue).sum();
        int totalConversions = series.orders().stream().mapToInt(Integer::intValue).sum();
        assertThat(totalScans).isEqualTo(1);
        assertThat(totalConversions).isEqualTo(0);

        verify(propertyViewPaymentRepository).findCreatedAtsAfter(any());
    }

    @Test
    void dedupeScanFingerprints_collapsesSameTokenIpWithin45Seconds() {
        Instant t0 = Instant.parse("2026-11-30T18:00:00Z");
        List<Instant> kept = AdminAnalyticsService.dedupeScanFingerprints(List.of(
                new Object[]{"tok", "10.0.0.1", t0},
                new Object[]{"tok", "10.0.0.1", t0.plusSeconds(2)},
                new Object[]{"tok", "10.0.0.1", t0.plusSeconds(50)},
                new Object[]{"tok", "10.0.0.2", t0.plusSeconds(3)}
        ));
        assertThat(kept).containsExactly(t0, t0.plusSeconds(50), t0.plusSeconds(3));
    }
}
