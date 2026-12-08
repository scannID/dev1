package com.scanny.integration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Transactional email delivery with stub-first behaviour.
 *
 * <ul>
 *   <li>{@code mode=stub} — log only (default; works without SMTP)</li>
 *   <li>{@code mode=live} — send via Spring {@link JavaMailSender} (SendGrid SMTP, etc.)</li>
 * </ul>
 */
@Service
public class StubMailDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(StubMailDeliveryService.class);

    private final String mode;
    private final String from;
    private final ObjectProvider<JavaMailSender> mailSender;

    public StubMailDeliveryService(
            @Value("${scanny.integrations.email.mode:stub}") String mode,
            @Value("${scanny.mail.from:noreply@kode.local}") String from,
            ObjectProvider<JavaMailSender> mailSender
    ) {
        this.mode = mode == null || mode.isBlank() ? "stub" : mode.trim();
        this.from = from;
        this.mailSender = mailSender;
    }

    public String mode() {
        return mode;
    }

    public boolean isLive() {
        return "live".equalsIgnoreCase(mode);
    }

    public void send(String to, String subject, String body) {
        if (!isLive()) {
            log.info("EMAIL STUB to={} subject={} body={}", to, subject, abbreviate(body));
            return;
        }
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("EMAIL live mode but JavaMailSender missing — falling back to stub log to={}", to);
            log.info("EMAIL STUB-FALLBACK to={} subject={}", to, subject);
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        sender.send(message);
    }

    private static String abbreviate(String body) {
        if (body == null) {
            return "";
        }
        String trimmed = body.replaceAll("\\s+", " ").trim();
        return trimmed.length() <= 160 ? trimmed : trimmed.substring(0, 160) + "…";
    }
}
