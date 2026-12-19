/** A plain notice shown at the top of every page until the product's own clinician reviewer has signed the content off. */
export function ProductNotice() {
  return (
    <div role="note" style={{ background: "#fff7e0", color: "#5c4300", padding: "8px 16px", fontSize: 13, textAlign: "center", borderBottom: "1px solid #f0dca0" }}>
      Women&apos;s health content here has not yet been reviewed by a clinician. It is exercise support, not a diagnosis or treatment. Your physiotherapist decides your programme.
    </div>
  );
}
