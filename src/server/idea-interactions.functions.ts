import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COMMENT_MAX_LENGTH } from "@/lib/interaction-policy";

const ideaId = z.string().regex(/^[1-9][0-9]{0,19}$/, "شناسه ایده نامعتبر است.");
const socialInput = z.object({ ideaId }).strict();

export type IdeaInteractionState = {
  ideaId: string;
  likes: number;
  comments: number;
  interests: number;
  liked: boolean;
  saved: boolean;
  interested: boolean;
  canComment: boolean;
  canReact: boolean;
  signedIn: boolean;
};

export type IdeaComment = {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  canReport: boolean;
};

export const getIdeaInteractionFn = createServerFn({ method: "GET" })
  .validator(socialInput)
  .handler(async ({ data }): Promise<IdeaInteractionState | null> => {
    const { readIdeaInteraction } = await import("./idea-interactions.server");
    return readIdeaInteraction(data.ideaId);
  });

export const getIdeaCommentsFn = createServerFn({ method: "GET" })
  .validator(z.object({ ideaId, page: z.number().int().min(1).max(1000) }).strict())
  .handler(
    async ({ data }): Promise<{ items: IdeaComment[]; total: number; totalPages: number }> => {
      const { readIdeaComments } = await import("./idea-interactions.server");
      return readIdeaComments(data.ideaId, data.page);
    },
  );

export const setIdeaReactionFn = createServerFn({ method: "POST" })
  .validator(
    z.object({ ideaId, kind: z.enum(["like", "save", "interest"]), active: z.boolean() }).strict(),
  )
  .handler(async ({ data }): Promise<IdeaInteractionState> => {
    const { writeIdeaReaction, readIdeaInteraction } = await import("./idea-interactions.server");
    await writeIdeaReaction(data.ideaId, data.kind, data.active);
    const state = await readIdeaInteraction(data.ideaId);
    if (!state) throw new Error("این ایده در دسترس نیست.");
    return state;
  });

export const addIdeaCommentFn = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        ideaId,
        body: z
          .string()
          .min(1)
          .max(COMMENT_MAX_LENGTH + 100),
      })
      .strict(),
  )
  .handler(async ({ data }): Promise<{ saved: true }> => {
    const { writeIdeaComment } = await import("./idea-interactions.server");
    await writeIdeaComment(data.ideaId, data.body);
    return { saved: true };
  });
