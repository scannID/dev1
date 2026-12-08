package com.scanny.repository;

import com.scanny.entity.RestaurantCustomer;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RestaurantCustomerRepository extends JpaRepository<RestaurantCustomer, String> {
    Optional<RestaurantCustomer> findByPhoneNormalized(String phoneNormalized);
}
