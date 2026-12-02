import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    act,
    fireEvent,
    render,
    screen
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import IntelliAnalysisButton
    from "../components/IntelliAnalysisButton.jsx";

import {
    requestIntelliAnalysis
} from "../services/intelliAnalysisService.js";

vi.mock(
    "../services/intelliAnalysisService.js",
    () => ({
        requestIntelliAnalysis: vi.fn()
    })
);

const coordinates = {
    owner: "openscout",
    repo: "demo",
    number: 42
};

const sampleReport = {
    analysisMethod: "deterministic-evidence-based",

    recommendation: {
        label: "Recommended with preparation"
    }
};

function deferredRequest() {
    let resolve;
    let reject;

    const promise = new Promise(
        (resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        }
    );

    return {
        promise,
        resolve,
        reject
    };
}

function renderButton(overrides = {}) {
    return render(
        <IntelliAnalysisButton
            {...coordinates}
            {...overrides}
        />
    );
}

beforeEach(() => {
    vi.resetAllMocks();

    requestIntelliAnalysis.mockResolvedValue(
        sampleReport
    );
});

describe("Intelli Analysis button", () => {

    it("renders the analysis button", () => {
        renderButton();

        expect(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        ).toBeInTheDocument();
    });

    it("does not request analysis on mount", () => {
        renderButton();

        expect(
            requestIntelliAnalysis
        ).not.toHaveBeenCalled();
    });

    it("starts analysis only after clicking", async () => {
        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(1);
    });

    it("passes the correct issue coordinates", async () => {
        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledWith({
            ...coordinates,
            signal: expect.any(AbortSignal)
        });
    });

    it("shows the loading state", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(
            "Generating Intelli Analysis..."
        );
    });

    it("disables the button while loading", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            screen.getByRole("button", {
                name: "Analyzing issue..."
            })
        ).toBeDisabled();
    });

    it("prevents duplicate requests during loading", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        renderButton();

        const button = screen.getByRole("button", {
            name: "Intelli Analysis"
        });

        act(() => {
            fireEvent.click(button);
            fireEvent.click(button);
            fireEvent.click(button);
        });

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(1);
    });

    it("shows a successful analysis state", async () => {
        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            await screen.findByText(
                "Intelli Analysis completed."
            )
        ).toBeInTheDocument();
    });

    it("displays the returned suitability label", async () => {
        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            await screen.findByText(
                "Suitability: Recommended with preparation"
            )
        ).toBeInTheDocument();
    });

    it("allows analysis to be requested again", async () => {
        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await user.click(
            await screen.findByRole("button", {
                name: "Run Intelli Analysis Again"
            })
        );

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(2);
    });

    it("displays backend failures", async () => {
        requestIntelliAnalysis.mockRejectedValue(
            new Error("GitHub API unavailable")
        );

        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "GitHub API unavailable"
        );
    });

    it("allows retry after failure", async () => {
        requestIntelliAnalysis
            .mockRejectedValueOnce(
                new Error("Temporary failure")
            )
            .mockResolvedValueOnce(sampleReport);

        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await user.click(
            await screen.findByRole("button", {
                name: "Retry Intelli Analysis"
            })
        );

        expect(
            await screen.findByText(
                "Intelli Analysis completed."
            )
        ).toBeInTheDocument();

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(2);

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument();
    });

    it("does not automatically retry failures", async () => {
        requestIntelliAnalysis.mockRejectedValue(
            new Error("Temporary failure")
        );

        const user = userEvent.setup();

        renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await screen.findByRole("alert");

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(1);
    });

    it("clears successful analysis when switching issues", async () => {
        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await screen.findByText(
            "Intelli Analysis completed."
        );

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        expect(
            screen.queryByText(
                "Intelli Analysis completed."
            )
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        ).toBeEnabled();

        expect(
            requestIntelliAnalysis
        ).toHaveBeenCalledTimes(1);
    });

    it("clears errors when switching issues", async () => {
        requestIntelliAnalysis.mockRejectedValue(
            new Error("Old issue error")
        );

        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await screen.findByRole("alert");

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument();
    });

    it("cancels pending analysis when switching issues", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        const signal =
            requestIntelliAnalysis.mock.calls[0][0].signal;

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        expect(signal.aborted).toBe(true);
    });

    it("ignores stale successful responses", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        await act(async () => {
            pending.resolve(sampleReport);
            await pending.promise;
        });

        expect(
            screen.queryByText(
                "Intelli Analysis completed."
            )
        ).not.toBeInTheDocument();
    });

    it("ignores stale rejected responses", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        await act(async () => {
            pending.reject(
                new Error("Stale request failure")
            );

            await pending.promise.catch(() => {});
        });

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument();
    });

    it("does not overwrite a newer issue report", async () => {
        const first = deferredRequest();
        const second = deferredRequest();

        requestIntelliAnalysis
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise);

        const user = userEvent.setup();

        const { rerender } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        rerender(
            <IntelliAnalysisButton
                {...coordinates}
                number={43}
            />
        );

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        await act(async () => {
            second.resolve({
                recommendation: {
                    label: "Recommended"
                }
            });

            await second.promise;
        });

        await act(async () => {
            first.resolve({
                recommendation: {
                    label: "Not recommended currently"
                }
            });

            await first.promise;
        });

        expect(
            screen.getByText("Suitability: Recommended")
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Suitability: Not recommended currently"
            )
        ).not.toBeInTheDocument();
    });

    it("cancels pending requests when unmounted", async () => {
        const pending = deferredRequest();

        requestIntelliAnalysis.mockReturnValue(
            pending.promise
        );

        const user = userEvent.setup();

        const { unmount } = renderButton();

        await user.click(
            screen.getByRole("button", {
                name: "Intelli Analysis"
            })
        );

        const signal =
            requestIntelliAnalysis.mock.calls[0][0].signal;

        unmount();

        expect(signal.aborted).toBe(true);
    });
});