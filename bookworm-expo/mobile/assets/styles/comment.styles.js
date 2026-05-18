// styles/comment.styles.js
import { StyleSheet } from "react-native";
import COLORS from "../../constants/colors";

const styles = StyleSheet.create({
  commentSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 12,
    gap: 8,
  },
  commentInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxHeight: 100,
    minHeight: 40,
  },
  commentSubmitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  commentSubmitButtonDisabled: {
    opacity: 0.5,
  },
  toggleCommentsButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 6,
  },
  toggleCommentsText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "600",
  },
  commentsListContainer: {
    maxHeight: 300,
  },
  commentItem: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 10,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  commentUsername: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  commentActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  editCommentButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: 4,
  },
  editCommentButtonText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "600",
  },
  deleteCommentButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: "#f44336",
    gap: 4,
  },
  deleteCommentButtonText: {
    fontSize: 12,
    color: "#f44336",
    fontWeight: "600",
  },
  editCommentContainer: {
    marginTop: 4,
    marginBottom: 4,
  },
  editCommentInput: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.primary,
    minHeight: 60,
    maxHeight: 120,
    marginBottom: 8,
  },
  editCommentActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  cancelEditButton: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelEditText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "500",
  },
  saveEditButton: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    minWidth: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  saveEditButtonDisabled: {
    opacity: 0.5,
  },
  saveEditText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },
  commentText: {
    fontSize: 14,
    color: COLORS.textDark,
    lineHeight: 20,
    marginBottom: 4,
  },
  commentDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontStyle: "italic",
  },
  loader: {
    marginVertical: 10,
  },
  noCommentsText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingVertical: 20,
    fontStyle: "italic",
  },
});

export default styles;

