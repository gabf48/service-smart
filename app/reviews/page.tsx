"use client";

import { ReviewsHero } from "./_components/ReviewsHero";
import { ReviewsList } from "./_components/ReviewsList";
import { ReviewModal } from "./_components/ReviewModal";
import { ReviewSchema } from "./_components/ReviewSchema";
import { useReviews } from "./_hooks/useReviews";
import { useReviewForm } from "./_hooks/useReviewForm";
import { useReviewsPage } from "./_hooks/useReviewsPage";
import { useAuth } from "../context/useAuth";

export default function Page() {
  const { user, loading: authLoading } = useAuth();
  const { reviews, avg, count, loading, errorMsg, fetchApproved } = useReviews();
  const form = useReviewForm(user);

  const page = useReviewsPage({
    errorMsg,
    fetchApproved,
    submitReview: form.submitReview,
    resetForm: form.reset,
  });

  if (authLoading) {
    return (
      <div className="space-bg min-h-dvh text-white" data-testid="reviews-page">
        <div className="mx-auto max-w-6xl px-4 py-14 text-white/70">
          Se încarcă...
        </div>
      </div>
    );
  }

  return (
    <div className="space-bg min-h-dvh text-white" data-testid="reviews-page">
      <ReviewSchema reviews={reviews} avgRating={avg} reviewCount={count} />
      <ReviewsHero
        avg={avg}
        count={count}
        onOpen={page.openModal}
        notice={page.pageNotice}
        onCloseNotice={() => page.setPageNotice(null)}
      />

      <div data-testid="reviews-list-section">
        <ReviewsList
          reviews={reviews}
          loading={loading}
          onRefresh={fetchApproved}
        />
      </div>

      <ReviewModal
        open={page.open}
        onClose={page.closeModal}
        submitting={form.submitting}
        isLogged={form.isLogged}
        computedLockedName={form.computedLockedName}
        rating={form.rating}
        setRating={form.setRating}
        displayName={form.displayName}
        setDisplayName={form.setDisplayName}
        email={form.email}
        setEmail={form.setEmail}
        phone={form.phone}
        setPhone={form.setPhone}
        comment={form.comment}
        setComment={form.setComment}
        MAX_FILES={form.MAX_FILES}
        pickedFiles={form.pickedFiles}
        previews={form.previews}
        onPickFiles={form.onPickFiles}
        removePicked={form.removePicked}
        onSubmit={page.handleSubmit}
        notice={page.modalNotice}
        onDismissNotice={() => page.setModalNotice(null)}
        uploadPct={form.uploadPct}
        maxCommentChars={form.MAX_COMMENT_CHARS ?? 1000}
      />
    </div>
  );
}