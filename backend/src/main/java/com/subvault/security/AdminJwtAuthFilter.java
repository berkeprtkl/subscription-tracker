package com.subvault.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * /api/admin/** endpoint'leri için özel JWT filtresi.
 * Sadece admin JWT token'larına (role=ADMIN claim'i olan) izin verir.
 */
@Component
public class AdminJwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;

    public AdminJwtAuthFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        if (path == null) return true;
        // Login endpoint'i bu filtreden muaf
        return !path.startsWith("/api/admin/") || path.equals("/api/admin/login") || path.equals("/api/admin/login/");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        final String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            sendUnauthorized(response, "Admin token gereklidir.");
            return;
        }

        final String jwtToken = authHeader.substring(7);

        try {
            // Token admin token'ı mı?
            if (!jwtUtil.isAdminToken(jwtToken)) {
                sendUnauthorized(response, "Geçersiz admin token.");
                return;
            }

            final String username = jwtUtil.extractEmail(jwtToken);

            if (username == null) {
                sendUnauthorized(response, "Geçersiz token.");
                return;
            }

            // SecurityContext'e ROLE_ADMIN yetkisiyle kaydet
            if (SecurityContextHolder.getContext().getAuthentication() == null) {
                UsernamePasswordAuthenticationToken authToken =
                        new UsernamePasswordAuthenticationToken(
                                username,
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                        );
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }

            filterChain.doFilter(request, response);

        } catch (Exception e) {
            sendUnauthorized(response, "Token doğrulanamadı.");
        }
    }

    private void sendUnauthorized(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"error\":\"" + message + "\"}");
    }
}
