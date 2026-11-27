package com.subvault.dto;

public class UpdateProfileRequest {
    private String currentPassword;
    private String name;
    private String email;
    private String newPassword;

    public UpdateProfileRequest() {
    }

    public UpdateProfileRequest(String currentPassword, String name, String email, String newPassword) {
        this.currentPassword = currentPassword;
        this.name = name;
        this.email = email;
        this.newPassword = newPassword;
    }

    public String getCurrentPassword() {
        return currentPassword;
    }

    public void setCurrentPassword(String currentPassword) {
        this.currentPassword = currentPassword;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getNewPassword() {
        return newPassword;
    }

    public void setNewPassword(String newPassword) {
        this.newPassword = newPassword;
    }
}