import { APIError, APIErrorType } from '../services/ErrorHandlingService';

export interface NotificationOptions {
    type: 'error' | 'warning' | 'info' | 'success';
    duration?: number;
    persistent?: boolean;
    actions?: Array<{
        label: string;
        action: () => void;
    }>;
}

export class ErrorDisplay {
    private container!: HTMLElement;
    private notifications = new Map<string, HTMLElement>();
    private retryCountdowns = new Map<string, NodeJS.Timeout>();

    constructor() {
        this.createContainer();
        this.setupEventListeners();
    }

    private createContainer(): void {
        this.container = document.createElement('div');
        this.container.id = 'error-notifications';
        this.container.className = 'error-notifications';
        document.body.appendChild(this.container);
    }

    private setupEventListeners(): void {
        window.addEventListener('api-error', (event: Event) => {
            const customEvent = event as CustomEvent;
            const { operationId, error, attempt, maxRetries, willRetry } = customEvent.detail;
            this.showAPIError(operationId, error, attempt, maxRetries, willRetry);
        });

        window.addEventListener('api-retry', (event: Event) => {
            const customEvent = event as CustomEvent;
            const { operationId, attempt, maxRetries } = customEvent.detail;
            this.showRetryCountdown(operationId, attempt, maxRetries, customEvent.detail.delay);
        });

        window.addEventListener('api-rate-limit', (event: Event) => {
            const customEvent = event as CustomEvent;
            const { operationId, retryAfter } = customEvent.detail;
            this.showRateLimitWarning(operationId, retryAfter);
        });

        window.addEventListener('api-success', (event: Event) => {
            const customEvent = event as CustomEvent;
            const { operationId } = customEvent.detail;
            this.clearNotification(operationId);
            this.showSuccess('Operation completed successfully!');
        });
    }

    public showAPIError(operationId: string, error: APIError, attempt: number, maxRetries: number, willRetry: boolean): void {
        const notificationId = `error_${operationId}`;

        let type: NotificationOptions['type'] = 'error';
        let message = error.userMessage;

        if (willRetry) {
            type = 'warning';
            message = `${error.userMessage} (Attempt ${attempt}/${maxRetries + 1})`;
        }

        const actions = [];

        if (error.type === APIErrorType.AUTHENTICATION) {
            actions.push({
                label: 'Check API Key',
                action: () => {
                    console.log('🔑 User should check API key configuration');
                    this.showInfo('Please check your OpenRouteService API key in the browser console.');
                }
            });
        }

        if (!willRetry && attempt > 1) {
            actions.push({
                label: 'Use Cached Routes',
                action: () => {
                    console.log('📂 Using cached routes instead');
                    this.clearNotification(notificationId);
                    this.showInfo('Switched to cached routes for better reliability.');
                }
            });
        }

        this.showNotification(notificationId, message, {
            type,
            persistent: willRetry || error.type === APIErrorType.RATE_LIMIT,
            actions
        });
    }

    public showRetryCountdown(operationId: string, attempt: number, maxRetries: number, delay: number): void {
        const notificationId = `retry_${operationId}`;
        const seconds = Math.ceil(delay / 1000);

        let remainingSeconds = seconds;
        const message = `Retrying in ${remainingSeconds}s... (${attempt}/${maxRetries})`;

        this.showNotification(notificationId, message, {
            type: 'info',
            persistent: true
        });

        const countdownInterval = setInterval(() => {
            remainingSeconds--;
            if (remainingSeconds <= 0) {
                clearInterval(countdownInterval);
                this.clearNotification(notificationId);
                return;
            }

            const notification = this.notifications.get(notificationId);
            if (notification) {
                const messageElement = notification.querySelector('.notification-message');
                if (messageElement) {
                    messageElement.textContent = `Retrying in ${remainingSeconds}s... (${attempt}/${maxRetries})`;
                }
            }
        }, 1000);

        this.retryCountdowns.set(notificationId, countdownInterval);
    }

    public showRateLimitWarning(operationId: string, retryAfterSeconds: number): void {
        const notificationId = `ratelimit_${operationId}`;

        let remainingSeconds = retryAfterSeconds;
        const updateMessage = () => `Rate limit reached. Waiting ${remainingSeconds}s before retry...`;

        this.showNotification(notificationId, updateMessage(), {
            type: 'warning',
            persistent: true,
            actions: [{
                label: 'Use Offline Mode',
                action: () => {
                    console.log('📱 Switching to offline mode');
                    this.clearNotification(notificationId);
                    this.showInfo('Switched to offline mode. Using fallback routes.');
                }
            }]
        });

        const countdownInterval = setInterval(() => {
            remainingSeconds--;
            if (remainingSeconds <= 0) {
                clearInterval(countdownInterval);
                this.clearNotification(notificationId);
                return;
            }

            const notification = this.notifications.get(notificationId);
            if (notification) {
                const messageElement = notification.querySelector('.notification-message');
                if (messageElement) {
                    messageElement.textContent = updateMessage();
                }
            }
        }, 1000);

        this.retryCountdowns.set(notificationId, countdownInterval);
    }

    public showError(message: string, duration?: number): void {
        this.showNotification(`error_${Date.now()}`, message, {
            type: 'error',
            duration
        });
    }

    public showWarning(message: string, duration?: number): void {
        this.showNotification(`warning_${Date.now()}`, message, {
            type: 'warning',
            duration
        });
    }

    public showInfo(message: string, duration?: number): void {
        this.showNotification(`info_${Date.now()}`, message, {
            type: 'info',
            duration: duration || 5000
        });
    }

    public showSuccess(message: string, duration?: number): void {
        this.showNotification(`success_${Date.now()}`, message, {
            type: 'success',
            duration: duration || 3000
        });
    }

    private showNotification(id: string, message: string, options: NotificationOptions): void {
        this.clearNotification(id);

        const notification = document.createElement('div');
        notification.className = `notification notification-${options.type}`;
        notification.setAttribute('data-id', id);

        const messageElement = document.createElement('div');
        messageElement.className = 'notification-message';
        messageElement.textContent = message;
        notification.appendChild(messageElement);

        if (options.actions && options.actions.length > 0) {
            const actionsContainer = document.createElement('div');
            actionsContainer.className = 'notification-actions';

            options.actions.forEach(action => {
                const button = document.createElement('button');
                button.className = 'notification-action-btn';
                button.textContent = action.label;
                button.onclick = () => {
                    action.action();
                };
                actionsContainer.appendChild(button);
            });

            notification.appendChild(actionsContainer);
        }

        const closeButton = document.createElement('button');
        closeButton.className = 'notification-close';
        closeButton.innerHTML = '×';
        closeButton.onclick = () => this.clearNotification(id);
        notification.appendChild(closeButton);

        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        this.container.appendChild(notification);

        this.notifications.set(id, notification);

        requestAnimationFrame(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        });

        if (!options.persistent && options.duration !== 0) {
            setTimeout(() => {
                this.clearNotification(id);
            }, options.duration || 5000);
        }
    }

    public clearNotification(id: string): void {
        const notification = this.notifications.get(id);
        if (!notification) return;

        const countdown = this.retryCountdowns.get(id);
        if (countdown) {
            clearInterval(countdown);
            this.retryCountdowns.delete(id);
        }

        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';

        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
            this.notifications.delete(id);
        }, 300);
    }

    public clearAllNotifications(): void {
        const notificationIds = Array.from(this.notifications.keys());
        notificationIds.forEach(id => this.clearNotification(id));
    }

    public getActiveNotifications(): string[] {
        return Array.from(this.notifications.keys());
    }

    public hasActiveErrors(): boolean {
        return Array.from(this.notifications.values()).some(notification =>
            notification.classList.contains('notification-error')
        );
    }

    public destroy(): void {
        this.clearAllNotifications();
        this.retryCountdowns.forEach(countdown => clearInterval(countdown));
        this.retryCountdowns.clear();

        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}