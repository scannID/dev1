package com.scanny.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Tracks which tenants received and read each broadcast.
 * One row per broadcast per tenant.
 */
@Entity
@Table(
    name = "property_broadcast_receipts",
    indexes = {
        @Index(name = "idx_broadcast_receipts_broadcast", columnList = "broadcast_id"),
        @Index(name = "idx_broadcast_receipts_tenant", columnList = "tenant_id"),
        @Index(name = "idx_broadcast_receipts_read", columnList = "broadcast_id,read_at")
    },
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_broadcast_tenant", columnNames = {"broadcast_id", "tenant_id"})
    }
)
public class PropertyBroadcastReceipt {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "broadcast_id", nullable = false)
    private PropertyBroadcast broadcast;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id", nullable = false)
    private RentTenant tenant;

    /** When this tenant received the broadcast (via any channel). */
    @Column(name = "sent_at", nullable = false)
    private Instant sentAt = Instant.now();

    /** When the tenant read/viewed the broadcast in-app (null = not read). */
    @Column(name = "read_at")
    private Instant readAt;

    /** Delivery channel used: IN_APP, WHATSAPP, EMAIL. */
    @Column(name = "delivery_channel", nullable = false, length = 32)
    private String deliveryChannel = "IN_APP";

    /** If delivery failed (WhatsApp/Email), store the error. */
    @Column(name = "delivery_error", length = 500)
    private String deliveryError;

    // ── Getters / setters ───────────────────────────────────────────────────

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public PropertyBroadcast getBroadcast() { return broadcast; }
    public void setBroadcast(PropertyBroadcast broadcast) { this.broadcast = broadcast; }

    public RentTenant getTenant() { return tenant; }
    public void setTenant(RentTenant tenant) { this.tenant = tenant; }

    public Instant getSentAt() { return sentAt; }
    public void setSentAt(Instant sentAt) { this.sentAt = sentAt; }

    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }

    public String getDeliveryChannel() { return deliveryChannel; }
    public void setDeliveryChannel(String deliveryChannel) { this.deliveryChannel = deliveryChannel; }

    public String getDeliveryError() { return deliveryError; }
    public void setDeliveryError(String deliveryError) { this.deliveryError = deliveryError; }
}
