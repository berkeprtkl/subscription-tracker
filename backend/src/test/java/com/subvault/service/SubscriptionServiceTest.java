package com.subvault.service;

import com.subvault.dto.SubscriptionRequest;
import com.subvault.entity.Subscription;
import com.subvault.entity.Subscription.BillingCycle;
import com.subvault.entity.User;
import com.subvault.repository.SubscriptionRepository;
import com.subvault.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SubscriptionServiceTest {

    @Mock SubscriptionRepository subscriptionRepository;
    @Mock UserRepository userRepository;

    SubscriptionService service;
    User owner;
    User other;

    @BeforeEach
    void setUp() {
        service = new SubscriptionService(subscriptionRepository, userRepository);
        owner = User.builder().id(UUID.randomUUID()).name("Owner").email("owner@x.com").build();
        other = User.builder().id(UUID.randomUUID()).name("Other").email("other@x.com").build();
    }

    private SubscriptionRequest request() {
        SubscriptionRequest r = new SubscriptionRequest();
        r.setPlatformName("Netflix");
        r.setPrice(new BigDecimal("199.90"));
        r.setCurrency("TRY");
        r.setBillingCycle(BillingCycle.MONTHLY);
        r.setNextBillingDate(LocalDate.now().plusDays(10));
        r.setCategory("Streaming");
        return r;
    }

    @Test
    void addSubscriptionAttachesUserAndSaves() {
        when(userRepository.findByEmail("owner@x.com")).thenReturn(Optional.of(owner));
        when(subscriptionRepository.save(any(Subscription.class))).thenAnswer(i -> i.getArgument(0));

        service.addSubscription("owner@x.com", request());

        ArgumentCaptor<Subscription> captor = ArgumentCaptor.forClass(Subscription.class);
        verify(subscriptionRepository).save(captor.capture());
        assertEquals("Netflix", captor.getValue().getPlatformName());
        assertEquals(owner, captor.getValue().getUser());
    }

    @Test
    void getMonthlyTotalReturnsZeroWhenNoSubscriptions() {
        when(userRepository.findByEmail("owner@x.com")).thenReturn(Optional.of(owner));
        when(subscriptionRepository.calculateMonthlyTotalByUserId(owner.getId())).thenReturn(null);

        assertEquals(BigDecimal.ZERO, service.getMonthlyTotal("owner@x.com"));
    }

    @Test
    void updateByNonOwnerIsDenied() {
        UUID subId = UUID.randomUUID();
        Subscription sub = Subscription.builder().id(subId).user(owner).platformName("Netflix").build();
        when(userRepository.findByEmail("other@x.com")).thenReturn(Optional.of(other));
        when(subscriptionRepository.findById(subId)).thenReturn(Optional.of(sub));

        assertThrows(AccessDeniedException.class,
                () -> service.updateSubscription("other@x.com", subId, request()));
        verify(subscriptionRepository, never()).save(any());
    }

    @Test
    void deleteByNonOwnerIsDenied() {
        UUID subId = UUID.randomUUID();
        Subscription sub = Subscription.builder().id(subId).user(owner).build();
        when(userRepository.findByEmail("other@x.com")).thenReturn(Optional.of(other));
        when(subscriptionRepository.findById(subId)).thenReturn(Optional.of(sub));

        assertThrows(AccessDeniedException.class, () -> service.deleteSubscription("other@x.com", subId));
        verify(subscriptionRepository, never()).delete(any());
    }

    @Test
    void deleteByOwnerSucceeds() {
        UUID subId = UUID.randomUUID();
        Subscription sub = Subscription.builder().id(subId).user(owner).build();
        when(userRepository.findByEmail("owner@x.com")).thenReturn(Optional.of(owner));
        when(subscriptionRepository.findById(subId)).thenReturn(Optional.of(sub));

        service.deleteSubscription("owner@x.com", subId);
        verify(subscriptionRepository).delete(sub);
    }

    @Test
    void hybridMultiCurrencyStatsCalculatesTryTotalAndNativeBreakdown() {
        Subscription trySub = Subscription.builder()
                .id(UUID.randomUUID())
                .user(owner)
                .platformName("Netflix")
                .price(new BigDecimal("200.00"))
                .currency("TRY")
                .billingCycle(BillingCycle.MONTHLY)
                .category("Streaming")
                .isTrial(false)
                .build();

        Subscription eurSub = Subscription.builder()
                .id(UUID.randomUUID())
                .user(owner)
                .platformName("Spotify Family")
                .price(new BigDecimal("20.00"))
                .currency("EUR")
                .billingCycle(BillingCycle.MONTHLY)
                .category("Music")
                .isTrial(false)
                .build();

        when(userRepository.findByEmail("owner@x.com")).thenReturn(Optional.of(owner));
        when(subscriptionRepository.findByUser(owner)).thenReturn(java.util.List.of(trySub, eurSub));

        java.util.Map<String, Object> stats = service.getFullStats("owner@x.com");

        assertNotNull(stats);
        assertTrue((Boolean) stats.get("hasForeignCurrency"));
        String breakdownText = (String) stats.get("formattedBreakdown");
        assertTrue(breakdownText.contains("200.00 ₺"));
        assertTrue(breakdownText.contains("20.00 €"));

        BigDecimal monthlyTotal = (BigDecimal) stats.get("monthlyTotal");
        // 200 TRY + (20 EUR * rate > 30) => total must be > 800 TRY
        assertTrue(monthlyTotal.compareTo(new BigDecimal("800.00")) > 0);
    }
}

