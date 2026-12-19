package com.agrirent.service;

import com.agrirent.common.enums.NotificationType;
import com.agrirent.common.enums.UserRole;
import com.agrirent.entity.Notification;
import com.agrirent.entity.User;
import com.agrirent.repository.NotificationRepository;
import com.agrirent.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * Dispatches in-app notifications ONLY after the caller's transaction commits.
 * Notification persistence failures are caught and logged so they never roll back
 * committed booking transactions. Uses only the existing {@code notifications} table.
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final ApplicationEventPublisher eventPublisher;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public void publishAfterCommit(
            UUID recipientUserId,
            UserRole recipientRole,
            NotificationType type,
            String title,
            String message,
            String linkTo) {
        if (recipientUserId == null) {
            return;
        }
        eventPublisher.publishEvent(new NotificationEvent(
                recipientUserId, recipientRole, type, title, message, linkTo));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handleNotificationEvent(NotificationEvent event) {
        try {
            User recipient = userRepository.findById(event.recipientUserId()).orElse(null);
            if (recipient == null) {
                return;
            }
            notificationRepository.save(Notification.builder()
                    .recipient(recipient)
                    .recipientRole(event.recipientRole())
                    .type(event.type())
                    .title(event.title())
                    .message(event.message())
                    .linkTo(event.linkTo())
                    .read(false)
                    .build());
        } catch (Exception ex) {
            log.warn("Failed to persist post-commit notification for user {} (type={}): {}",
                    event.recipientUserId(), event.type(), ex.getMessage());
        }
    }

    public record NotificationEvent(
            UUID recipientUserId,
            UserRole recipientRole,
            NotificationType type,
            String title,
            String message,
            String linkTo
    ) {
    }
}
