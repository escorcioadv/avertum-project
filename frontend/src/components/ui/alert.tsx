import React from 'react';
import { clsx } from 'clsx';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XCircleIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  description?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  icon?: React.ReactNode;
  showIcon?: boolean;
}

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({
    className,
    variant = 'info',
    title,
    description,
    dismissible = false,
    onDismiss,
    icon,
    showIcon = true,
    children,
    ...props
  }, ref) => {
    const baseStyles = "relative rounded-lg border p-4";

    const variants = {
      info: {
        container: "border-blue-200 bg-blue-50 text-blue-800",
        icon: "text-blue-400",
        title: "text-blue-800",
        description: "text-blue-700"
      },
      success: {
        container: "border-green-200 bg-green-50 text-green-800",
        icon: "text-green-400",
        title: "text-green-800",
        description: "text-green-700"
      },
      warning: {
        container: "border-yellow-200 bg-yellow-50 text-yellow-800",
        icon: "text-yellow-400",
        title: "text-yellow-800",
        description: "text-yellow-700"
      },
      error: {
        container: "border-red-200 bg-red-50 text-red-800",
        icon: "text-red-400",
        title: "text-red-800",
        description: "text-red-700"
      }
    };

    const defaultIcons = {
      info: InformationCircleIcon,
      success: CheckCircleIcon,
      warning: ExclamationTriangleIcon,
      error: XCircleIcon
    };

    const IconComponent = defaultIcons[variant];
    const variantStyles = variants[variant];

    return (
      <div
        className={clsx(
          baseStyles,
          variantStyles.container,
          className
        )}
        ref={ref}
        role="alert"
        {...props}
      >
        <div className="flex">
          {showIcon && (
            <div className="flex-shrink-0">
              {icon || (
                <IconComponent
                  className={clsx("h-5 w-5", variantStyles.icon)}
                  aria-hidden="true"
                />
              )}
            </div>
          )}

          <div className={clsx("flex-1", showIcon && "ml-3")}>
            {title && (
              <h3 className={clsx("text-sm font-medium", variantStyles.title)}>
                {title}
              </h3>
            )}

            {description && (
              <div className={clsx(
                "text-sm",
                title ? "mt-2" : "",
                variantStyles.description
              )}>
                {description}
              </div>
            )}

            {children && (
              <div className={clsx(
                "text-sm",
                (title || description) ? "mt-2" : "",
                variantStyles.description
              )}>
                {children}
              </div>
            )}
          </div>

          {dismissible && onDismiss && (
            <div className="ml-auto pl-3">
              <div className="-mx-1.5 -my-1.5">
                <button
                  type="button"
                  className={clsx(
                    "inline-flex rounded-md p-1.5 focus:outline-none focus:ring-2 focus:ring-offset-2",
                    variant === 'info' && "text-blue-500 hover:bg-blue-100 focus:ring-blue-600",
                    variant === 'success' && "text-green-500 hover:bg-green-100 focus:ring-green-600",
                    variant === 'warning' && "text-yellow-500 hover:bg-yellow-100 focus:ring-yellow-600",
                    variant === 'error' && "text-red-500 hover:bg-red-100 focus:ring-red-600"
                  )}
                  onClick={onDismiss}
                  aria-label="Fechar alerta"
                >
                  <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

Alert.displayName = "Alert";

export interface AlertDescriptionProps extends React.HTMLAttributes<HTMLDivElement> {}

const AlertDescription = React.forwardRef<HTMLDivElement, AlertDescriptionProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        className={clsx('text-sm', className)}
        ref={ref}
        {...props}
      >
        {children}
      </div>
    )
  }
)

AlertDescription.displayName = "AlertDescription";

export { Alert, AlertDescription };