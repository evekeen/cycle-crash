export enum APIErrorType {
    RATE_LIMIT = 'RATE_LIMIT',
    NETWORK_ERROR = 'NETWORK_ERROR',
    INVALID_REQUEST = 'INVALID_REQUEST',
    SERVER_ERROR = 'SERVER_ERROR',
    TIMEOUT = 'TIMEOUT',
    QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
    AUTHENTICATION = 'AUTHENTICATION',
    UNKNOWN = 'UNKNOWN'
}

export interface APIError {
    type: APIErrorType;
    message: string;
    statusCode?: number;
    retryAfter?: number;
    retryable: boolean;
    userMessage: string;
    technicalDetails?: string;
}

export interface RetryConfig {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
    jitterPercent: number;
}

export class ErrorHandlingService {
    private static readonly DEFAULT_RETRY_CONFIG: RetryConfig = {
        maxRetries: 2,
        baseDelay: 2000,
        maxDelay: 32000,
        backoffMultiplier: 2,
        jitterPercent: 25
    };

    private static retryAttempts = new Map<string, number>();
    private static lastRetryTime = new Map<string, number>();

    public static parseAPIError(error: any): APIError {
        console.log('🔍 DEBUG: ErrorHandlingService parsing error:', {
            error: error,
            errorType: typeof error,
            errorConstructor: error?.constructor?.name,
            errorKeys: error ? Object.keys(error) : [],
            message: error?.message,
            status: error?.status,
            statusCode: error?.statusCode,
            response: error?.response,
            request: error?.request,
            stack: error?.stack
        });

        if (!error) {
            return this.createError(APIErrorType.UNKNOWN, 'Unknown error occurred');
        }

        const statusCode = error.status || error.statusCode || error.response?.status;
        const message = error.message || error.response?.data?.message || 'Unknown error';

        console.log('🔍 DEBUG: Extracted error info:', {
            statusCode,
            message,
            hasResponse: !!error.response,
            hasRequest: !!error.request
        });

        switch (statusCode) {
            case 429:
                const retryAfter = this.extractRetryAfter(error);
                return {
                    type: APIErrorType.RATE_LIMIT,
                    message: 'Rate limit exceeded',
                    statusCode: 429,
                    retryAfter,
                    retryable: true,
                    userMessage: `API rate limit reached. Retrying in ${retryAfter || 'a few'} seconds...`,
                    technicalDetails: message
                };

            case 400:
                return {
                    type: APIErrorType.INVALID_REQUEST,
                    message: 'Invalid request parameters',
                    statusCode: 400,
                    retryable: false,
                    userMessage: 'Invalid route request. Using alternative route...',
                    technicalDetails: message
                };

            case 401:
            case 403:
                return {
                    type: APIErrorType.AUTHENTICATION,
                    message: 'Authentication failed',
                    statusCode,
                    retryable: false,
                    userMessage: 'API authentication failed. Check your API key.',
                    technicalDetails: message
                };

            case 500:
            case 502:
            case 503:
            case 504:
                return {
                    type: APIErrorType.SERVER_ERROR,
                    message: 'Server error',
                    statusCode,
                    retryable: true,
                    userMessage: 'Server temporarily unavailable. Retrying...',
                    technicalDetails: message
                };

            default:
                console.log('🔍 DEBUG: Checking message patterns for:', message);

                if (message.toLowerCase().includes('failed to fetch') ||
                    message.toLowerCase().includes('network') ||
                    message.toLowerCase().includes('timeout') ||
                    message.toLowerCase().includes('connection') ||
                    error.name === 'TypeError' && message.toLowerCase().includes('fetch')) {
                    console.log('🔍 DEBUG: Classified as NETWORK_ERROR');
                    return {
                        type: APIErrorType.NETWORK_ERROR,
                        message: 'Network connection failed',
                        retryable: true,
                        userMessage: 'Network error. Checking connection...',
                        technicalDetails: message
                    };
                }

                if (message.toLowerCase().includes('quota')) {
                    console.log('🔍 DEBUG: Classified as QUOTA_EXCEEDED');
                    return {
                        type: APIErrorType.QUOTA_EXCEEDED,
                        message: 'API quota exceeded',
                        retryable: false,
                        userMessage: 'Daily API quota reached. Using cached routes.',
                        technicalDetails: message
                    };
                }

                console.log('🔍 DEBUG: Classified as UNKNOWN error');
                return this.createError(APIErrorType.UNKNOWN, message);
        }
    }

    private static createError(type: APIErrorType, message: string): APIError {
        return {
            type,
            message,
            retryable: type === APIErrorType.NETWORK_ERROR || type === APIErrorType.SERVER_ERROR,
            userMessage: 'Something went wrong. Trying alternative approach...',
            technicalDetails: message
        };
    }

    private static extractRetryAfter(error: any): number | undefined {
        const retryAfter = error.response?.headers?.['retry-after'] ||
                          error.headers?.['retry-after'] ||
                          error.retryAfter;

        if (retryAfter) {
            const parsed = parseInt(retryAfter, 10);
            return isNaN(parsed) ? undefined : parsed * 1000;
        }

        return undefined;
    }

    public static async executeWithRetry<T>(
        operation: () => Promise<T>,
        operationId: string,
        config: Partial<RetryConfig> = {}
    ): Promise<T> {
        const retryConfig = { ...this.DEFAULT_RETRY_CONFIG, ...config };
        let lastError: APIError;

        for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
            try {
                if (attempt > 0) {
                    const delay = this.calculateDelay(attempt, retryConfig);
                    console.log(`🔄 Retry attempt ${attempt}/${retryConfig.maxRetries} in ${delay}ms`);

                    this.dispatchRetryEvent(operationId, attempt, retryConfig.maxRetries, delay);
                    await this.delay(delay);
                }

                const result = await operation();
                this.retryAttempts.delete(operationId);
                this.lastRetryTime.delete(operationId);

                if (attempt > 0) {
                    console.log(`✅ Operation succeeded after ${attempt} retries`);
                    this.dispatchSuccessEvent(operationId);
                }

                return result;

            } catch (error) {
                lastError = this.parseAPIError(error);

                console.warn(`⚠️ Attempt ${attempt + 1} failed:`, lastError.message);
                this.dispatchErrorEvent(operationId, lastError, attempt, retryConfig.maxRetries);

                if (!lastError.retryable || attempt === retryConfig.maxRetries) {
                    console.error(`❌ Operation failed after ${attempt + 1} attempts:`, lastError);
                    this.retryAttempts.delete(operationId);
                    this.lastRetryTime.delete(operationId);
                    throw lastError;
                }

                this.retryAttempts.set(operationId, attempt + 1);
                this.lastRetryTime.set(operationId, Date.now());

                if (lastError.type === APIErrorType.RATE_LIMIT && lastError.retryAfter) {
                    const customDelay = Math.min(lastError.retryAfter, retryConfig.maxDelay);
                    console.log(`⏳ Rate limited. Waiting ${customDelay}ms before retry`);
                    this.dispatchRateLimitEvent(operationId, customDelay);
                    await this.delay(customDelay);
                    continue;
                }
            }
        }

        throw lastError!;
    }

    private static calculateDelay(attempt: number, config: RetryConfig): number {
        const exponentialDelay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1);
        const clampedDelay = Math.min(exponentialDelay, config.maxDelay);

        const jitterRange = clampedDelay * (config.jitterPercent / 100);
        const jitter = (Math.random() - 0.5) * 2 * jitterRange;

        return Math.max(0, Math.round(clampedDelay + jitter));
    }

    private static delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    public static getRetryStatus(operationId: string): { attempts: number; lastRetry: number } | null {
        const attempts = this.retryAttempts.get(operationId);
        const lastRetry = this.lastRetryTime.get(operationId);

        if (attempts === undefined || lastRetry === undefined) {
            return null;
        }

        return { attempts, lastRetry };
    }

    public static clearRetryStatus(operationId: string): void {
        this.retryAttempts.delete(operationId);
        this.lastRetryTime.delete(operationId);
    }

    private static dispatchErrorEvent(operationId: string, error: APIError, attempt: number, maxRetries: number): void {
        const event = new CustomEvent('api-error', {
            detail: {
                operationId,
                error,
                attempt: attempt + 1,
                maxRetries,
                willRetry: error.retryable && attempt < maxRetries
            }
        });
        window.dispatchEvent(event);
    }

    private static dispatchRetryEvent(operationId: string, attempt: number, maxRetries: number, delay: number): void {
        const event = new CustomEvent('api-retry', {
            detail: {
                operationId,
                attempt,
                maxRetries,
                delay
            }
        });
        window.dispatchEvent(event);
    }

    private static dispatchRateLimitEvent(operationId: string, delay: number): void {
        const event = new CustomEvent('api-rate-limit', {
            detail: {
                operationId,
                delay,
                retryAfter: Math.ceil(delay / 1000)
            }
        });
        window.dispatchEvent(event);
    }

    private static dispatchSuccessEvent(operationId: string): void {
        const event = new CustomEvent('api-success', {
            detail: { operationId }
        });
        window.dispatchEvent(event);
    }

    public static addEventListener(eventType: string, callback: (event: CustomEvent) => void): void {
        window.addEventListener(`api-${eventType}`, callback as EventListener);
    }

    public static removeEventListener(eventType: string, callback: (event: CustomEvent) => void): void {
        window.removeEventListener(`api-${eventType}`, callback as EventListener);
    }
}