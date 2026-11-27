package com.subvault.config;

import com.subvault.service.AdminService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Uygulama başladığında varsayılan admin kullanıcısını oluşturur.
 * Admin bilgileri application.properties'den okunur.
 * Zaten bir admin varsa hiçbir şey yapmaz.
 */
@Component
public class AdminInitializer implements ApplicationRunner {

    private final AdminService adminService;

    @Value("${admin.username}")
    private String adminUsername;

    @Value("${admin.password}")
    private String adminPassword;

    @Value("${admin.email}")
    private String adminEmail;

    @Value("${admin.displayName:SubVault Admin}")
    private String adminDisplayName;

    public AdminInitializer(AdminService adminService) {
        this.adminService = adminService;
    }

    @Override
    public void run(ApplicationArguments args) {
        adminService.initializeDefaultAdmin(
                adminUsername,
                adminPassword,
                adminEmail,
                adminDisplayName
        );
    }
}
