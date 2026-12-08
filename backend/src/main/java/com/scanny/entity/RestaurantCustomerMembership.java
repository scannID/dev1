package com.scanny.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(
        name = "restaurant_customer_memberships",
        uniqueConstraints = @UniqueConstraint(columnNames = {"customer_id", "business_id"})
)
public class RestaurantCustomerMembership {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private RestaurantCustomer customer;

    @Column(name = "business_id", nullable = false, length = 64)
    private String businessId;

    @Column(name = "first_order_at", nullable = false)
    private Instant firstOrderAt;

    @Column(name = "last_order_at", nullable = false)
    private Instant lastOrderAt;

    @Column(name = "order_count", nullable = false)
    private int orderCount = 1;

    @Column(name = "marketing_consent", nullable = false)
    private boolean marketingConsent = false;

    @Column(name = "marketing_opted_in_at")
    private Instant marketingOptedInAt;

    @Column(name = "unsubscribed_at")
    private Instant unsubscribedAt;

    @Column(name = "referral_code", unique = true, length = 24)
    private String referralCode;

    @Column(name = "referred_by_membership_id", length = 36)
    private String referredByMembershipId;

    @Column(name = "loyalty_points_balance", nullable = false)
    private int loyaltyPointsBalance = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public RestaurantCustomer getCustomer() {
        return customer;
    }

    public void setCustomer(RestaurantCustomer customer) {
        this.customer = customer;
    }

    public String getBusinessId() {
        return businessId;
    }

    public void setBusinessId(String businessId) {
        this.businessId = businessId;
    }

    public Instant getFirstOrderAt() {
        return firstOrderAt;
    }

    public void setFirstOrderAt(Instant firstOrderAt) {
        this.firstOrderAt = firstOrderAt;
    }

    public Instant getLastOrderAt() {
        return lastOrderAt;
    }

    public void setLastOrderAt(Instant lastOrderAt) {
        this.lastOrderAt = lastOrderAt;
    }

    public int getOrderCount() {
        return orderCount;
    }

    public void setOrderCount(int orderCount) {
        this.orderCount = orderCount;
    }

    public boolean isMarketingConsent() {
        return marketingConsent;
    }

    public void setMarketingConsent(boolean marketingConsent) {
        this.marketingConsent = marketingConsent;
    }

    public Instant getMarketingOptedInAt() {
        return marketingOptedInAt;
    }

    public void setMarketingOptedInAt(Instant marketingOptedInAt) {
        this.marketingOptedInAt = marketingOptedInAt;
    }

    public Instant getUnsubscribedAt() {
        return unsubscribedAt;
    }

    public void setUnsubscribedAt(Instant unsubscribedAt) {
        this.unsubscribedAt = unsubscribedAt;
    }

    public String getReferralCode() {
        return referralCode;
    }

    public void setReferralCode(String referralCode) {
        this.referralCode = referralCode;
    }

    public String getReferredByMembershipId() {
        return referredByMembershipId;
    }

    public void setReferredByMembershipId(String referredByMembershipId) {
        this.referredByMembershipId = referredByMembershipId;
    }

    public int getLoyaltyPointsBalance() {
        return loyaltyPointsBalance;
    }

    public void setLoyaltyPointsBalance(int loyaltyPointsBalance) {
        this.loyaltyPointsBalance = loyaltyPointsBalance;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public boolean canReceiveMarketing() {
        return marketingConsent && unsubscribedAt == null;
    }
}
