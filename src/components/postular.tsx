import { Form } from "./client";
import { postular } from "@/lib/actions";
export function Postular({ id, sm }: { id: string; sm?: boolean }) {
  return <Form action={postular} submit="Postularme" btn={`btn pri ${sm ? "sm" : "wide"}`}><input type="hidden" name="process_id" value={id} /></Form>;
}
