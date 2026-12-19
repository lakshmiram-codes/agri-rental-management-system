package com.agrirent.booking;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.common.exception.InvalidStateTransitionException;
import com.agrirent.entity.GroupBookingMember;
import com.agrirent.service.BookingStateMachine;
import com.agrirent.service.GroupBookingService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BookingStateMachineAndCostShareTest {

    @Test
    void validatesLifecycleTransitionsAndReservingStatuses() {
        assertThat(BookingStateMachine.RESERVING_STATUSES).containsExactlyInAnyOrder(
                BookingStatus.APPROVED,
                BookingStatus.SCHEDULED,
                BookingStatus.ASSIGNED,
                BookingStatus.IN_PROGRESS);

        assertThat(BookingStateMachine.canTransition(BookingStatus.PENDING, BookingStatus.APPROVED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.PENDING, BookingStatus.REJECTED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.APPROVED, BookingStatus.SCHEDULED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.SCHEDULED, BookingStatus.ASSIGNED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.ASSIGNED, BookingStatus.IN_PROGRESS)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.COMPLETED, BookingStatus.VERIFIED)).isTrue();
        assertThat(BookingStateMachine.canTransition(BookingStatus.COMPLETED, BookingStatus.DISPUTED)).isTrue();

        // Invalid jumps & terminal states
        assertThatThrownBy(() -> BookingStateMachine.assertTransition(BookingStatus.PENDING, BookingStatus.SCHEDULED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> BookingStateMachine.assertTransition(BookingStatus.REJECTED, BookingStatus.APPROVED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> BookingStateMachine.assertTransition(BookingStatus.CANCELLED, BookingStatus.APPROVED))
                .isInstanceOf(InvalidStateTransitionException.class);
        assertThatThrownBy(() -> BookingStateMachine.assertTransition(BookingStatus.VERIFIED, BookingStatus.CANCELLED))
                .isInstanceOf(InvalidStateTransitionException.class);
    }

    @Test
    void allocatesExactCostSharesWithRoundingRemainderAdjustment() {
        // 100.00 split 3 equal ways -> 33.33, 33.33, 33.34 (exact sum = 100.00)
        List<GroupBookingMember> equalThree = List.of(
                GroupBookingMember.builder().landArea(new BigDecimal("1.00")).build(),
                GroupBookingMember.builder().landArea(new BigDecimal("1.00")).build(),
                GroupBookingMember.builder().landArea(new BigDecimal("1.00")).build()
        );
        GroupBookingService.allocateExactShares(equalThree, new BigDecimal("3.00"), new BigDecimal("100.00"));
        assertThat(equalThree.get(0).getAllocatedCostShare()).isEqualByComparingTo("33.33");
        assertThat(equalThree.get(1).getAllocatedCostShare()).isEqualByComparingTo("33.33");
        assertThat(equalThree.get(2).getAllocatedCostShare()).isEqualByComparingTo("33.34");
        BigDecimal sum3 = equalThree.stream().map(GroupBookingMember::getAllocatedCostShare)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(sum3).isEqualByComparingTo("100.00");

        // 1000.00 split across unequal areas totaling 7.00 -> exact sum = 1000.00
        List<GroupBookingMember> unequal = List.of(
                GroupBookingMember.builder().landArea(new BigDecimal("1.10")).build(),
                GroupBookingMember.builder().landArea(new BigDecimal("2.30")).build(),
                GroupBookingMember.builder().landArea(new BigDecimal("1.70")).build(),
                GroupBookingMember.builder().landArea(new BigDecimal("1.90")).build()
        );
        GroupBookingService.allocateExactShares(unequal, new BigDecimal("7.00"), new BigDecimal("1000.00"));
        BigDecimal sumUnequal = unequal.stream().map(GroupBookingMember::getAllocatedCostShare)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(sumUnequal).isEqualByComparingTo("1000.00");
    }
}
