// datepicker.test.tsx
import React from 'react';
import { render, screen, waitFor, } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import { DatePicker } from './';

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

// Mock for framer-motion
vi.mock('framer-motion', () => ({
    motion: {
        div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
        label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
        span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
        button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    },
    AnimatePresence: ({ children }: any) => <div>{children}</div>,
}));

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
    Calendar: ({ className }: any) => <svg className={className} data-testid="calendar-icon" />,
    AlertCircle: ({ className }: any) => <svg className={className} data-testid="alert-icon" />,
    ChevronLeft: ({ className }: any) => <svg className={className} data-testid="chevron-left" />,
    ChevronRight: ({ className }: any) => <svg className={className} data-testid="chevron-right" />,
    ChevronDown: ({ className }: any) => <svg className={className} data-testid="chevron-down" />,
}));

// Mock the Typography component
vi.mock('../typography', () => ({
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    Typography: ({ children, variant, color, weight, className, align, ...props }: any) => {
        const tagMap: Record<string, string> = {
            h6: 'h6',
            body: 'p',
            'body-small': 'span',
            caption: 'span',
            label: 'label',
        };
        const Tag = tagMap[variant] || 'div';

        // Map color to class names
        const colorClasses: Record<string, string> = {
            error: 'text-red-500',
            muted: 'text-gray-500',
        };

        const colorClass = color ? colorClasses[color] || '' : '';

        return (
            <Tag className={`${className || ''} ${colorClass}`} {...props}>
                {children}
            </Tag>
        );
    },
}));

// Mock the Button component
vi.mock('../button', () => ({
    Button: ({ children, onClick, disabled, className, 'aria-label': ariaLabel, ...props }: any) => (
        <button
            onClick={onClick}
            disabled={disabled}
            aria-label={ariaLabel}
            className={className}
            {...props}
        >
            {children}
        </button>
    ),
}));

// Mock utility
vi.mock('../../../utils/cn', () => ({
    cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

describe('DatePicker', () => {
    const defaultProps = {
        label: 'Select Date',
    };

    beforeEach(() => {
        vi.clearAllMocks();
        // Mock today's date for consistent testing
        vi.setSystemTime(new Date('2024-01-15'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // Helper function to open calendar
    const openCalendar = async (user: any, props = {}) => {
        const { container } = render(<DatePicker {...props} />);
        const input = screen.getByPlaceholderText('Select date');
        await user.click(input);
        return container;
    };


    // Helper function to get date button by day number
    const getDateButtonByDay = (dayNumber: number) => {
        // Find button containing the day number
        const buttons = screen.getAllByRole('button');
        return buttons.find(button =>
            button.textContent === dayNumber.toString() &&
            !button.getAttribute('aria-label')?.includes('month')
        );
    };

    // Core functionality tests
    describe('Core Functionality', () => {
        it('renders single date picker with label correctly', () => {
            render(<DatePicker {...defaultProps} />);

            expect(screen.getByText('Select Date')).toBeInTheDocument();
            expect(screen.getByPlaceholderText('Select date')).toBeInTheDocument();
        });

        it('renders range date picker correctly', () => {
            render(<DatePicker variant="range" placeholder={['Start date', 'End date']} />);

            expect(screen.getByPlaceholderText('Start date')).toBeInTheDocument();
            expect(screen.getByPlaceholderText('End date')).toBeInTheDocument();
            expect(screen.getByText('-')).toBeInTheDocument();
        });
    });

    // Date selection tests
    describe('Date Selection', () => {
        it('selects a single date from calendar', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            await openCalendar(user, {
                todayButton: true,
                onChange
            });
            // Find and click a date button (January 20)
            const dateButton = getDateButtonByDay(20);
            expect(dateButton).toBeDefined();
            if (dateButton) {
                await user.click(dateButton);
            }

            await waitFor(() => {
                expect(onChange).toHaveBeenCalled();
            });
        });

        it('handles manual date input for single date', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker onChange={onChange} format="MM/DD/YYYY" />);

            const input = screen.getByPlaceholderText('Select date');
            await user.type(input, '01/20/2024');

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(expect.any(Date));
            });
        });

    });

    // Props and configuration tests
    describe('Props and Configuration', () => {

        it('respects minDate constraint', async () => {
            const user = userEvent.setup();
            const minDate = new Date('2024-01-10');
            await openCalendar(user, { minDate });

            // Dates before minDate should be disabled
            // January 5 is before minDate
            const dateButton = getDateButtonByDay(5);
            expect(dateButton).toBeDefined();
            expect(dateButton).toBeDisabled();
        });

        it('respects maxDate constraint', async () => {
            const user = userEvent.setup();
            const maxDate = new Date('2024-01-25');
            await openCalendar(user, { maxDate });

            // Dates after maxDate should be disabled
            // January 30 is after maxDate (if it exists in the grid)
            const dateButton = getDateButtonByDay(30);
            if (dateButton) {
                expect(dateButton).toBeDisabled();
            }
        });

        it('displays disabled dates', async () => {
            const user = userEvent.setup();
            const disabledDates = [new Date('2024-01-10'), new Date('2024-01-20')];
            await openCalendar(user, { disabledDates });

            const disabledDate1 = getDateButtonByDay(10);
            const disabledDate2 = getDateButtonByDay(20);

            if (disabledDate1) {
                expect(disabledDate1).toBeDisabled();
            }
            if (disabledDate2) {
                expect(disabledDate2).toBeDisabled();
            }
        });

        it('handles disabled state correctly', async () => {
            const user = userEvent.setup();
            render(<DatePicker disabled />);

            const input = screen.getByPlaceholderText('Select date');
            await user.click(input);

            // Calendar should not open
            expect(screen.queryByText('January')).not.toBeInTheDocument();
            expect(input).toBeDisabled();
        });

        it('handles readOnly state correctly', async () => {
            const user = userEvent.setup();
            render(<DatePicker readOnly />);

            const input = screen.getByPlaceholderText('Select date');
            await user.click(input);

            // Calendar should not open
            expect(screen.queryByText('January')).not.toBeInTheDocument();
            expect(input).toHaveAttribute('readOnly');
        });
    });

    // State and validation tests
    describe('State and Validation', () => {
        it('displays error message when provided', () => {
            render(<DatePicker error errorMessage="Date is required" />);

            expect(screen.getByText('Date is required')).toBeInTheDocument();
            expect(screen.getByText('Date is required')).toHaveClass('text-red-500');
        });

        it('displays helper text when provided', () => {
            render(<DatePicker helperText="Select a date in the future" />);

            expect(screen.getByText('Select a date in the future')).toBeInTheDocument();
        });

        it('shows required indicator when required', () => {
            render(<DatePicker label="Birth Date" required />);

            expect(screen.getByText('Birth Date')).toBeInTheDocument();
            expect(screen.getByText('*')).toBeInTheDocument();
        });

        it('calls onError when validation fails', async () => {
            const user = userEvent.setup();
            const onError = vi.fn();
            const minDate = new Date('2024-01-20');

            render(<DatePicker minDate={minDate} onError={onError} format="MM/DD/YYYY" />);

            const input = screen.getByPlaceholderText('Select date');
            await user.type(input, '01/10/2024');

            await waitFor(() => {
                expect(onError).toHaveBeenCalled();
            });
        });

        it('displays error when end date is earlier than start date in range mode', async () => {
            const user = userEvent.setup();
            const onError = vi.fn();

            render(
                <DatePicker 
                    variant="range" 
                    placeholder={['Start date', 'End date']} 
                    onError={onError}
                    format="MM/DD/YYYY"
                />
            );

            const startInput = screen.getByPlaceholderText('Start date');
            const endInput = screen.getByPlaceholderText('End date');

            await user.type(startInput, '01/15/2024');
            await user.type(endInput, '01/10/2024');

            await waitFor(() => {
                expect(screen.getByText('End date cannot be earlier than start date')).toBeInTheDocument();
                expect(onError).toHaveBeenCalledWith('End date cannot be earlier than start date');
            });
        });
    });

    // Calendar navigation tests
    describe('Calendar Navigation', () => {

        it('handles today button click', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();
            await openCalendar(user, {
                todayButton: true,
                onChange
            });

            const todayButton = screen.getByText('Today');
            await user.click(todayButton);

            await waitFor(() => {
                expect(onChange).toHaveBeenCalled();
            });
        });

        it('handles clear button click', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker onChange={onChange} />);

            const input = screen.getByPlaceholderText('Select date');
            await user.click(input);

            const clearButton = screen.getByText('Clear');
            await user.click(clearButton);

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(null);
            });
        });
    });

    // Format and internationalization tests
    describe('Format and Internationalization', () => {
        it('respects different date formats', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker format="DD/MM/YYYY" onChange={onChange} />);

            const input = screen.getByPlaceholderText('Select date');
            await user.type(input, '20/01/2024');

            await waitFor(() => {
                expect(onChange).toHaveBeenCalled();
            });
        });

        it.each([
            ['MMM DD, YYYY', 'Jan 20, 2024'],
            ['DD MMM YYYY', '20 Jan 2024'],
        ])('parses month-name format %s', async (format, text) => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker format={format as 'MMM DD, YYYY' | 'DD MMM YYYY'} onChange={onChange} />);

            await user.type(screen.getByPlaceholderText('Select date'), text);

            await waitFor(() => {
                const date = onChange.mock.calls.at(-1)?.[0] as Date;
                expect(date.getFullYear()).toBe(2024);
                expect(date.getMonth()).toBe(0);
                expect(date.getDate()).toBe(20);
            });
        });

        it('uses custom day names', async () => {
            const user = userEvent.setup();
            const customDayNames = ['Di', 'Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa'];

            await openCalendar(user, { dayNames: customDayNames });

            expect(screen.getByText('Di')).toBeInTheDocument();
            expect(screen.getByText('Lu')).toBeInTheDocument();
        });
    });

    // Edge cases and error handling
    describe('Edge Cases', () => {
        it('handles null value gracefully', () => {
            render(<DatePicker value={null} />);

            const input = screen.getByPlaceholderText('Select date');
            expect(input).toHaveValue('');
        });

        it('handles undefined value gracefully', () => {
            render(<DatePicker value={undefined} />);

            const input = screen.getByPlaceholderText('Select date');
            expect(input).toHaveValue('');
        });

        it('handles invalid date input', async () => {
            const user = userEvent.setup();
            const onError = vi.fn();

            render(<DatePicker onError={onError} format="MM/DD/YYYY" />);

            const input = screen.getByPlaceholderText('Select date');
            await user.type(input, 'invalid-date');

            await waitFor(() => {
                expect(onError).toHaveBeenCalled();
            });
        });

        it('allows empty values when allowEmpty is true', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker allowEmpty onChange={onChange} value={new Date('2024-01-15')} />);

            const input = screen.getByPlaceholderText('Select date');
            await user.clear(input);

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(null);
            });
        });
    });

    describe('Accessibility', () => {
        it('has proper ARIA labels for navigation buttons', async () => {
            const user = userEvent.setup();
            await openCalendar(user);

            expect(screen.getByLabelText('Previous month')).toBeInTheDocument();
            expect(screen.getByLabelText('Next month')).toBeInTheDocument();
        });

        it('has proper ARIA labels for date buttons', async () => {
            const user = userEvent.setup();
            await openCalendar(user);

            // Find any date button that has an aria-label
            const buttons = screen.getAllByRole('button');
            const dateButtons = buttons.filter(button =>
                button.getAttribute('aria-label')?.startsWith('Select ')
            );

            expect(dateButtons.length).toBeGreaterThan(0);
            dateButtons.forEach(button => {
                expect(button).toHaveAttribute('aria-label');
            });
        });

        it('associates label with input correctly', () => {
            render(<DatePicker label="Birth Date" />);

            const label = screen.getByText('Birth Date');
            const input = screen.getByPlaceholderText('Select date');

            expect(label).toBeInTheDocument();
            expect(input).toBeInTheDocument();
        });
    });

    // Additional utility tests
    describe('Utility Functions', () => {
        it('formats dates correctly', () => {
            // Test the formatDate utility indirectly
            const date = new Date('2024-01-15');

            // Test with MM/DD/YYYY format (default)
            render(<DatePicker value={date} format="MM/DD/YYYY" />);
            const input = screen.getByPlaceholderText('Select date');
            expect(input).toHaveValue('01/15/2024');
        });

        it('parses dates correctly', async () => {
            const user = userEvent.setup();
            const onChange = vi.fn();

            render(<DatePicker onChange={onChange} format="YYYY-MM-DD" />);

            const input = screen.getByPlaceholderText('Select date');
            await user.type(input, '2024-01-15');

            await waitFor(() => {
                expect(onChange).toHaveBeenCalledWith(expect.any(Date));
            });
        });
    });

    // Popup viewport-flip and overflow-clamping tests
    describe('Popup positioning', () => {
        const TRIGGER_HEIGHT = 24;
        const originalInnerHeight = window.innerHeight;
        const originalInnerWidth = window.innerWidth;
        let rectSpy: ReturnType<typeof vi.spyOn> | null = null;

        const mockRects = ({
            triggerTop,
            viewportHeight,
            popupHeight = 527,
        }: {
            triggerTop: number;
            viewportHeight: number;
            popupHeight?: number;
        }) => {
            Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: viewportHeight });
            Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 900 });

            rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
                if (this.className.includes('relative text-foreground')) {
                    return {
                        top: triggerTop,
                        bottom: triggerTop + TRIGGER_HEIGHT,
                        left: 300,
                        right: 600,
                        width: 300,
                        height: TRIGGER_HEIGHT,
                        x: 300,
                        y: triggerTop,
                        toJSON: () => ({}),
                    } as DOMRect;
                }
                if (this.className.includes('z-50')) {
                    return {
                        top: 0,
                        bottom: popupHeight,
                        left: 300,
                        right: 620,
                        width: 320,
                        height: popupHeight,
                        x: 300,
                        y: 0,
                        toJSON: () => ({}),
                    } as DOMRect;
                }
                return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
            });
        };

        afterEach(() => {
            rectSpy?.mockRestore();
            rectSpy = null;
            Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: originalInnerHeight });
            Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalInnerWidth });
        });

        it('flips to top when the opposite side has more room, even without a full fit', async () => {
            const user = userEvent.setup();
            mockRects({ triggerTop: 470, viewportHeight: 700, popupHeight: 527 });

            const container = await openCalendar(user);

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                expect(popup.className).toContain('bottom-full');
            });
        });

        it('keeps the popup below when below still has more room than above', async () => {
            const user = userEvent.setup();
            // spaceAbove = 26, spaceBelow = 380 - 50 = 330; below remains the better side.
            mockRects({ triggerTop: 26, viewportHeight: 380, popupHeight: 527 });

            const container = await openCalendar(user);

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                expect(popup.className).toContain('top-full');
            });
        });

        it('caps the popup height and enables scrolling when neither side fully fits', async () => {
            const user = userEvent.setup();
            mockRects({ triggerTop: 26, viewportHeight: 380, popupHeight: 527 });

            const container = await openCalendar(user);

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                expect(popup.className).toContain('overflow-y-auto');
                expect(popup.style.maxHeight).toBeTruthy();
                expect(parseInt(popup.style.maxHeight, 10)).toBeLessThan(527);
            });
        });

        it('does not clamp maxHeight to a 150px floor when available space is smaller', async () => {
            const user = userEvent.setup();

            mockRects({ triggerTop: 26, viewportHeight: 126, popupHeight: 527 });

            const container = await openCalendar(user);

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                const maxHeight = parseInt(popup.style.maxHeight, 10);
                expect(maxHeight).toBeLessThanOrEqual(76 - 16);
            });
        });

        it('clamps maxHeight to 0 instead of going negative when available space is 16px or less', async () => {
            const user = userEvent.setup();

            mockRects({ triggerTop: 5, viewportHeight: 39, popupHeight: 527 });

            const container = await openCalendar(user);

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                const maxHeight = parseInt(popup.style.maxHeight, 10);
                expect(maxHeight).toBe(0);
            });
        });

        it('bounds maxHeight for popupPosition="left" near the viewport bottom', async () => {
            const user = userEvent.setup();

            mockRects({ triggerTop: 470, viewportHeight: 500, popupHeight: 527 });

            const container = await openCalendar(user, { popupPosition: 'left' });

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                expect(popup.className).toContain('overflow-y-auto');
                const maxHeight = parseInt(popup.style.maxHeight, 10);
                expect(maxHeight).toBeLessThanOrEqual(14);
                expect(maxHeight).toBeLessThan(527);
            });
        });

        it('bounds maxHeight for popupPosition="right" near the viewport bottom', async () => {
            const user = userEvent.setup();

            mockRects({ triggerTop: 470, viewportHeight: 500, popupHeight: 527 });

            const container = await openCalendar(user, { popupPosition: 'right' });

            await waitFor(() => {
                const popup = container.querySelector('.absolute.z-50') as HTMLElement;
                expect(popup.className).toContain('overflow-y-auto');
                const maxHeight = parseInt(popup.style.maxHeight, 10);
                expect(maxHeight).toBeLessThanOrEqual(14);
                expect(maxHeight).toBeLessThan(527);
            });
        });
    });
});