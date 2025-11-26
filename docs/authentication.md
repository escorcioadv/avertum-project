# 🔐 Guia de Autenticação - SaaS Jurídico

Este guia explica como implementar autenticação na API do sistema SaaS Jurídico Preventivo.

## 📋 Visão Geral

O sistema utiliza **JWT (JSON Web Tokens)** para autenticação, com um esquema de **access token** e **refresh token** para maior segurança. Cada usuário pertence a uma clínica (tenant), garantindo isolamento total dos dados.

## 🔑 Fluxo de Autenticação

### 1. Registro de Usuário

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "usuario@clinica.com.br",
  "password": "MinhaSenh@123",
  "name": "João Silva",
  "phone": "+55 11 99999-9999",
  "tenantId": "tenant_123",
  "role": "ADMIN"
}
```

**Response (201):**
```json
{
  "user": {
    "id": "user_456",
    "email": "usuario@clinica.com.br",
    "name": "João Silva",
    "role": "ADMIN",
    "tenantId": "tenant_123",
    "status": "ACTIVE"
  },
  "message": "User registered successfully"
}
```

### 2. Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "usuario@clinica.com.br",
  "password": "MinhaSenh@123"
}
```

**Response (200):**
```json
{
  "tokens": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 3600
  },
  "user": {
    "id": "user_456",
    "email": "usuario@clinica.com.br",
    "name": "João Silva",
    "role": "ADMIN",
    "tenantId": "tenant_123"
  }
}
```

### 3. Usando Access Token

Para acessar endpoints protegidos, inclua o access token no header:

```http
GET /api/auth/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4. Renovando Tokens

Quando o access token expira (1 hora), use o refresh token:

```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (200):**
```json
{
  "tokens": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 3600
  }
}
```

## 🏗️ Estrutura do JWT

### Access Token Payload

```json
{
  "sub": "user_456",
  "email": "usuario@clinica.com.br",
  "name": "João Silva",
  "role": "ADMIN",
  "tenantId": "tenant_123",
  "iat": 1640995200,
  "exp": 1640998800,
  "type": "access"
}
```

### Refresh Token Payload

```json
{
  "sub": "user_456",
  "tokenId": "refresh_789",
  "iat": 1640995200,
  "exp": 1641081600,
  "type": "refresh"
}
```

## 🔒 Implementação Frontend

### JavaScript/TypeScript

```typescript
class AuthService {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    // Recupera tokens do localStorage ao inicializar
    this.accessToken = localStorage.getItem('accessToken');
    this.refreshToken = localStorage.getItem('refreshToken');
  }

  async login(email: string, password: string) {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    const data = await response.json();

    // Salva tokens
    this.accessToken = data.tokens.accessToken;
    this.refreshToken = data.tokens.refreshToken;

    localStorage.setItem('accessToken', this.accessToken);
    localStorage.setItem('refreshToken', this.refreshToken);

    return data.user;
  }

  async makeAuthenticatedRequest(url: string, options: RequestInit = {}) {
    // Adiciona token de autorização
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${this.accessToken}`
    };

    let response = await fetch(url, { ...options, headers });

    // Se token expirou, tenta renovar
    if (response.status === 401 && this.refreshToken) {
      try {
        await this.refreshTokens();

        // Refaz a requisição com novo token
        headers['Authorization'] = `Bearer ${this.accessToken}`;
        response = await fetch(url, { ...options, headers });
      } catch (error) {
        // Refresh falhou, redireciona para login
        this.logout();
        window.location.href = '/login';
        throw error;
      }
    }

    return response;
  }

  async refreshTokens() {
    if (!this.refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refreshToken: this.refreshToken })
    });

    if (!response.ok) {
      throw new Error('Token refresh failed');
    }

    const data = await response.json();

    // Atualiza tokens
    this.accessToken = data.tokens.accessToken;
    this.refreshToken = data.tokens.refreshToken;

    localStorage.setItem('accessToken', this.accessToken);
    localStorage.setItem('refreshToken', this.refreshToken);
  }

  logout() {
    // Limpa tokens
    this.accessToken = null;
    this.refreshToken = null;

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');

    // Opcional: notifica o servidor
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refreshToken: this.refreshToken })
    });
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  getToken(): string | null {
    return this.accessToken;
  }
}

// Uso
const authService = new AuthService();

// Login
try {
  const user = await authService.login('user@example.com', 'password');
  console.log('Logged in as:', user.name);
} catch (error) {
  console.error('Login failed:', error);
}

// Fazendo requisições autenticadas
try {
  const response = await authService.makeAuthenticatedRequest('/api/complaints');
  const complaints = await response.json();
} catch (error) {
  console.error('Request failed:', error);
}
```

### React Hook

```typescript
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  tenantId: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Verifica se existe token válido ao inicializar
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    const token = localStorage.getItem('accessToken');

    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/auth/verify-token', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      } else {
        // Token inválido, remove
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Login failed');
    }

    const data = await response.json();

    // Salva tokens
    localStorage.setItem('accessToken', data.tokens.accessToken);
    localStorage.setItem('refreshToken', data.tokens.refreshToken);

    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);

    // Opcional: notifica servidor
    fetch('/api/auth/logout', { method: 'POST' });
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      isLoading,
      isAuthenticated: !!user
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Componente de rota protegida
interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    // Redireciona para login
    window.location.href = '/login';
    return null;
  }

  return <>{children}</>;
}
```

## 🔄 Recuperação de Senha

### 1. Solicitar Reset

```http
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "usuario@clinica.com.br"
}
```

### 2. Redefinir Senha

```http
POST /api/auth/reset-password
Content-Type: application/json

{
  "token": "reset_token_from_email",
  "newPassword": "NovaSenha123!"
}
```

## ⚡ Rate Limiting

O sistema implementa rate limiting para proteger contra ataques:

| Endpoint | Limite | Janela |
|----------|--------|---------|
| `/api/auth/login` | 10 tentativas | 15 minutos |
| `/api/auth/register` | 5 tentativas | 15 minutos |
| `/api/auth/refresh` | 20 tentativas | 15 minutos |
| `/api/auth/forgot-password` | 3 tentativas | 15 minutos |
| `/api/auth/reset-password` | 5 tentativas | 15 minutos |

### Resposta de Rate Limit

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests, please try again later"
  }
}
```

## 🛡️ Segurança

### Boas Práticas

1. **Armazenamento Seguro**:
   - Use `httpOnly` cookies quando possível
   - Evite `localStorage` em ambientes sensíveis
   - Considere usar `sessionStorage` para maior segurança

2. **Verificação de Token**:
   - Sempre verifique a validade do token antes de usar
   - Implemente renovação automática
   - Limpe tokens inválidos imediatamente

3. **HTTPS Obrigatório**:
   - Nunca envie tokens por HTTP não criptografado
   - Use HTTPS em produção

4. **Logout Seguro**:
   - Sempre limpe tokens do cliente
   - Notifique o servidor para invalidar refresh tokens

### Implementação de Interceptor (Axios)

```typescript
import axios from 'axios';

// Configuração do axios com interceptors
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3001'
});

// Interceptor para adicionar token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor para tratar tokens expirados
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Tenta renovar token
      const refreshToken = localStorage.getItem('refreshToken');

      if (refreshToken) {
        try {
          const refreshResponse = await axios.post('/api/auth/refresh', {
            refreshToken
          });

          const { tokens } = refreshResponse.data;
          localStorage.setItem('accessToken', tokens.accessToken);
          localStorage.setItem('refreshToken', tokens.refreshToken);

          // Refaz a requisição original
          error.config.headers.Authorization = `Bearer ${tokens.accessToken}`;
          return api.request(error.config);
        } catch (refreshError) {
          // Refresh falhou, redireciona para login
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
```

## 🏥 Multi-tenant

### Isolamento Automático

O sistema automaticamente isola dados por tenant usando o `tenantId` do token JWT. Não é necessário incluir `tenantId` nas requisições - ele é extraído do token.

### Verificação de Permissões

```typescript
// Backend - middleware de verificação
export function requirePermission(permission: Permission) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user;

    if (!user) {
      return reply.status(401).send({ error: { message: 'Authentication required' } });
    }

    // Verifica se o usuário tem a permissão necessária
    const hasPermission = await checkUserPermission(user.id, permission);

    if (!hasPermission) {
      return reply.status(403).send({ error: { message: 'Permission denied' } });
    }
  };
}
```

## 🔧 Troubleshooting

### Problemas Comuns

1. **Token expirado**:
   - Implemente renovação automática
   - Verifique validade antes de usar

2. **CORS issues**:
   - Configure CORS no backend
   - Use proxy em desenvolvimento

3. **Rate limit atingido**:
   - Implemente retry com backoff
   - Monitore tentativas de login

4. **Refresh token inválido**:
   - Redirecione para login
   - Limpe todos os tokens

### Debug

```typescript
// Decodificar JWT para debug (NÃO usar em produção)
function decodeJWT(token: string) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    console.log('Token payload:', payload);
    console.log('Expires at:', new Date(payload.exp * 1000));
    return payload;
  } catch (error) {
    console.error('Invalid token:', error);
    return null;
  }
}
```

---

Para mais informações sobre implementação específica, consulte:
- [Documentação da API](./api/openapi.yaml)
- [Coleção Postman](./api/postman-collection.json)
- [Guia de Desenvolvimento](./development.md)