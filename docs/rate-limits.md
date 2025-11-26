# ⏱️ Rate Limits e Uso da API - SaaS Jurídico

Este documento descreve os limites de taxa (rate limits) e diretrizes de uso para a API do sistema SaaS Jurídico Preventivo.

## 📋 Visão Geral

O sistema implementa rate limiting para proteger contra:
- Ataques de força bruta
- Spam de requisições
- Abuso da API
- Sobrecarga do servidor

## 🛡️ Rate Limits por Endpoint

### Autenticação

| Endpoint | Limite | Janela | Observações |
|----------|--------|---------|-------------|
| `POST /api/auth/login` | 10 tentativas | 15 minutos | Por IP address |
| `POST /api/auth/register` | 5 tentativas | 15 minutos | Por IP address |
| `POST /api/auth/refresh` | 20 tentativas | 15 minutos | Por IP address |
| `POST /api/auth/forgot-password` | 3 tentativas | 15 minutos | Por IP address |
| `POST /api/auth/reset-password` | 5 tentativas | 15 minutos | Por IP address |

### Endpoints Públicos

| Endpoint | Limite | Janela | Observações |
|----------|--------|---------|-------------|
| `POST /public/complaints` | 5 reclamações | 1 hora | Por IP address |
| `GET /public/complaints/:protocol` | 20 consultas | 15 minutos | Por IP address |
| `POST /public/documents/fill/:token` | 10 submissions | 1 hora | Por IP + token |
| `POST /public/nps/:token` | 5 respostas | 1 hora | Por IP + token |

### Endpoints Autenticados

| Categoria | Limite | Janela | Observações |
|-----------|--------|---------|-------------|
| **Geral** | 1000 req/min | 1 minuto | Por usuário |
| **Upload de arquivos** | 50 uploads | 1 hora | Por tenant |
| **Geração de PDFs** | 100 gerações | 1 hora | Por tenant |
| **Envio de emails** | 200 emails | 1 hora | Por tenant |
| **Busca/Filtros** | 300 req/min | 1 minuto | Por usuário |

## 📊 Limites por Plano

### Plano Basic

```json
{
  "users": 5,
  "complaints": 100,
  "documents": 20,
  "npsSurveys": 10,
  "storageMB": 512,
  "apiCallsMonth": 5000,
  "emailsMonth": 500
}
```

### Plano Standard

```json
{
  "users": 15,
  "complaints": 500,
  "documents": 100,
  "npsSurveys": 50,
  "storageMB": 2048,
  "apiCallsMonth": 15000,
  "emailsMonth": 2000
}
```

### Plano Premium

```json
{
  "users": 50,
  "complaints": 2000,
  "documents": 500,
  "npsSurveys": 200,
  "storageMB": 10240,
  "apiCallsMonth": 50000,
  "emailsMonth": 10000
}
```

### Plano Enterprise

```json
{
  "users": -1,
  "complaints": -1,
  "documents": -1,
  "npsSurveys": -1,
  "storageMB": 102400,
  "apiCallsMonth": 200000,
  "emailsMonth": 50000
}
```

*Nota: -1 indica ilimitado*

## 🚦 Headers de Rate Limit

Todas as respostas incluem headers informativos:

```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995260
X-RateLimit-Window: 60
```

### Descrição dos Headers

- `X-RateLimit-Limit`: Limite máximo de requisições
- `X-RateLimit-Remaining`: Requisições restantes na janela atual
- `X-RateLimit-Reset`: Timestamp Unix quando o limite reseta
- `X-RateLimit-Window`: Tamanho da janela em segundos

## ❌ Resposta de Rate Limit Excedido

### HTTP 429 - Too Many Requests

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests, please try again later",
    "details": {
      "limit": 10,
      "window": 900,
      "retryAfter": 300
    }
  }
}
```

### Headers Adicionais

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 300
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1640995560
```

## 🔄 Estratégias de Retry

### Exponential Backoff

```typescript
class APIClient {
  private async requestWithRetry(
    url: string,
    options: RequestInit,
    maxRetries: number = 3
  ): Promise<Response> {
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        const response = await fetch(url, options);

        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          const delay = retryAfter
            ? parseInt(retryAfter) * 1000
            : Math.pow(2, attempt) * 1000; // Exponential backoff

          console.log(`Rate limited. Retrying after ${delay}ms`);
          await this.sleep(delay);
          attempt++;
          continue;
        }

        return response;
      } catch (error) {
        if (attempt === maxRetries) {
          throw error;
        }

        const delay = Math.pow(2, attempt) * 1000;
        await this.sleep(delay);
        attempt++;
      }
    }

    throw new Error('Max retry attempts exceeded');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### Rate Limit Aware Client

```typescript
class RateLimitedClient {
  private requestTimes: number[] = [];
  private readonly maxRequestsPerMinute = 60;

  async makeRequest(url: string, options: RequestInit): Promise<Response> {
    // Remove timestamps mais antigos que 1 minuto
    const oneMinuteAgo = Date.now() - 60000;
    this.requestTimes = this.requestTimes.filter(time => time > oneMinuteAgo);

    // Se atingiu o limite, espera
    if (this.requestTimes.length >= this.maxRequestsPerMinute) {
      const oldestRequest = this.requestTimes[0];
      const waitTime = oneMinuteAgo - oldestRequest + 1000; // +1s de buffer

      console.log(`Rate limit would be exceeded. Waiting ${waitTime}ms`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    // Registra o timestamp da requisição
    this.requestTimes.push(Date.now());

    return fetch(url, options);
  }
}
```

## 📈 Monitoramento de Uso

### Verificar Uso Atual

```http
GET /api/tenants/me/usage
Authorization: Bearer <token>
```

**Response:**
```json
{
  "tenantId": "tenant_123",
  "usage": {
    "limits": {
      "users": 15,
      "complaints": 500,
      "documents": 100,
      "npsSurveys": 50,
      "storageMB": 2048,
      "apiCallsMonth": 15000
    },
    "current": {
      "users": 8,
      "complaints": 127,
      "documents": 23,
      "npsSurveys": 5,
      "storageMB": 456,
      "apiCallsMonth": 3750
    },
    "percentage": {
      "users": 53.3,
      "complaints": 25.4,
      "documents": 23.0,
      "npsSurveys": 10.0,
      "storageMB": 22.3,
      "apiCallsMonth": 25.0
    }
  }
}
```

### Alertas de Uso

O sistema envia alertas automáticos quando o uso atinge:
- 80% do limite: Aviso por email
- 90% do limite: Aviso urgente
- 95% do limite: Aviso crítico
- 100% do limite: Suspensão temporária

## 🛠️ Implementação Client-Side

### React Hook para Rate Limiting

```typescript
import { useState, useCallback } from 'react';

interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
  window: number;
}

export function useRateLimit() {
  const [rateLimitInfo, setRateLimitInfo] = useState<RateLimitInfo | null>(null);
  const [isLimited, setIsLimited] = useState(false);

  const updateRateLimitInfo = useCallback((response: Response) => {
    const limit = response.headers.get('X-RateLimit-Limit');
    const remaining = response.headers.get('X-RateLimit-Remaining');
    const reset = response.headers.get('X-RateLimit-Reset');
    const window = response.headers.get('X-RateLimit-Window');

    if (limit && remaining && reset && window) {
      const info: RateLimitInfo = {
        limit: parseInt(limit),
        remaining: parseInt(remaining),
        reset: parseInt(reset),
        window: parseInt(window)
      };

      setRateLimitInfo(info);
      setIsLimited(info.remaining === 0);
    }

    if (response.status === 429) {
      setIsLimited(true);
    }
  }, []);

  return {
    rateLimitInfo,
    isLimited,
    updateRateLimitInfo
  };
}

// Uso do hook
function MyComponent() {
  const { rateLimitInfo, isLimited, updateRateLimitInfo } = useRateLimit();

  const makeRequest = async () => {
    try {
      const response = await fetch('/api/complaints');
      updateRateLimitInfo(response);

      if (!response.ok) {
        throw new Error('Request failed');
      }

      const data = await response.json();
      // Processa dados...
    } catch (error) {
      console.error('Request failed:', error);
    }
  };

  return (
    <div>
      {rateLimitInfo && (
        <div>
          Requests remaining: {rateLimitInfo.remaining}/{rateLimitInfo.limit}
          {isLimited && <p>Rate limited! Try again later.</p>}
        </div>
      )}
      <button onClick={makeRequest} disabled={isLimited}>
        Make Request
      </button>
    </div>
  );
}
```

### Queue de Requisições

```typescript
class RequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private processing = false;
  private readonly delayBetweenRequests = 100; // 100ms entre requests

  async add<T>(requestFn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await requestFn();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });

      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0) {
      const request = this.queue.shift()!;

      try {
        await request();
      } catch (error) {
        console.error('Queued request failed:', error);
      }

      // Aguarda antes da próxima requisição
      if (this.queue.length > 0) {
        await new Promise(resolve =>
          setTimeout(resolve, this.delayBetweenRequests)
        );
      }
    }

    this.processing = false;
  }
}

// Uso
const requestQueue = new RequestQueue();

// Em vez de fazer requisições diretas:
// const response = await fetch('/api/complaints');

// Use a queue:
const response = await requestQueue.add(() => fetch('/api/complaints'));
```

## 🔧 Configuração Personalizada

### Limites Customizados

Clínicas Enterprise podem solicitar limites customizados:

```http
PUT /api/tenants/{tenantId}/plan
Authorization: Bearer <super-admin-token>
Content-Type: application/json

{
  "plan": "enterprise",
  "customLimits": {
    "users": 200,
    "complaints": 10000,
    "documents": 2000,
    "npsSurveys": 500,
    "storageMB": 51200,
    "apiCallsMonth": 500000,
    "emailsMonth": 100000
  }
}
```

### Whitelist de IPs

Para integrações críticas, é possível configurar IPs com limites especiais através do suporte técnico.

## 📱 Rate Limits para Aplicações Mobile

### Recomendações

1. **Cache agressivo**: Mantenha dados localmente
2. **Sincronização em lote**: Agrupe operações
3. **Background sync**: Use quando o app estiver em background
4. **Retry inteligente**: Implemente backoff exponencial

### Exemplo Flutter/Dart

```dart
class RateLimitedApiClient {
  static const int maxRequestsPerMinute = 60;
  final List<DateTime> _requestTimes = [];

  Future<http.Response> makeRequest(String url, {Map<String, String>? headers}) async {
    await _checkRateLimit();

    _requestTimes.add(DateTime.now());

    try {
      final response = await http.get(Uri.parse(url), headers: headers);

      if (response.statusCode == 429) {
        final retryAfter = response.headers['retry-after'];
        if (retryAfter != null) {
          await Future.delayed(Duration(seconds: int.parse(retryAfter)));
          return makeRequest(url, headers: headers); // Retry
        }
      }

      return response;
    } catch (e) {
      throw e;
    }
  }

  Future<void> _checkRateLimit() async {
    final now = DateTime.now();
    final oneMinuteAgo = now.subtract(Duration(minutes: 1));

    // Remove requests mais antigos que 1 minuto
    _requestTimes.removeWhere((time) => time.isBefore(oneMinuteAgo));

    if (_requestTimes.length >= maxRequestsPerMinute) {
      final waitUntil = _requestTimes.first.add(Duration(minutes: 1));
      final waitDuration = waitUntil.difference(now);

      if (waitDuration.inMilliseconds > 0) {
        await Future.delayed(waitDuration);
      }
    }
  }
}
```

## 🚨 Troubleshooting

### Problemas Comuns

1. **429 constante**: Reduzir frequência de requisições
2. **Timeouts**: Implementar retry com backoff
3. **Limits inesperados**: Verificar configuração do plano
4. **Uso excessivo**: Analisar padrões de uso

### Debug Rate Limits

```bash
# Teste rate limit de login
for i in {1..15}; do
  curl -X POST http://localhost:3001/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com","password":"wrong"}' \
    -w "Status: %{http_code}, Time: %{time_total}s\n" \
    -s -o /dev/null
  sleep 1
done
```

### Logs do Sistema

```bash
# Monitorar rate limits no servidor
tail -f logs/rate-limit.log | grep "RATE_LIMIT_HIT"

# Verificar padrões de uso
grep "429" logs/access.log | awk '{print $1}' | sort | uniq -c | sort -nr
```

---

Para mais informações:
- [Documentação da API](./api/openapi.yaml)
- [Guia de Autenticação](./authentication.md)
- [Suporte Técnico](mailto:suporte@escorcio.com.br)