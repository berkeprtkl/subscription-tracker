package com.subvault.dto;

/**
 * Admin giriş isteği için DTO.
 */
public class AdminLoginRequest {

    private String username;
    private String password;

    public AdminLoginRequest() {}

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
}
