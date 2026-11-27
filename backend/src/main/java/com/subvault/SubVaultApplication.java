package com.subvault;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * SubVault Uygulamasının giriş noktası.
 * @EnableScheduling → Cron job'ların çalışabilmesi için gerekli.
 * @EnableAsync → AuditLog gibi arka plan görevleri için gerekli.
 */
@SpringBootApplication
@EnableScheduling
@EnableAsync
public class SubVaultApplication {

    public static void main(String[] args) {
        SpringApplication.run(SubVaultApplication.class, args);
    }
}
