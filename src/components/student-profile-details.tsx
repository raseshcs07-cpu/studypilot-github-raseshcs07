import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

function useStudentProfileDetails(userId: string) {
  return useQuery({
    queryKey: ["student-profile-details", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name,student_class,student_bio,student_photo")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

async function resizePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 5 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (!side) throw new Error("This image could not be read.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image editing is unavailable in this browser.");
    context.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    bitmap.close();
  }
}

export function StudentProfileCard({
  userId,
  fallbackName,
}: {
  userId: string;
  fallbackName: string;
}) {
  const { data, isLoading, isError } = useStudentProfileDetails(userId);
  const name = data?.display_name?.trim() || fallbackName;
  return (
    <div className="flex items-start gap-4">
      {data?.student_photo?.startsWith("data:image/jpeg;base64,") ? (
        <img src={data.student_photo} alt="" className="size-16 rounded-full object-cover" />
      ) : (
        <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-semibold">
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="min-w-0">
        <h3 className="font-semibold text-foreground">{name}</h3>
        {isLoading && <p className="text-sm text-muted-foreground">Loading profile…</p>}
        {isError && (
          <p className="text-sm text-destructive">Profile details could not be loaded.</p>
        )}
        {data?.student_class && (
          <p className="text-sm text-muted-foreground">{data.student_class}</p>
        )}
        {data?.student_bio && (
          <p className="mt-1 whitespace-pre-wrap text-sm">{data.student_bio}</p>
        )}
      </div>
    </div>
  );
}

export function StudentProfileEditor({ userId }: { userId: string }) {
  const query = useStudentProfileDetails(userId);
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!query.data) return;
    setName(query.data.display_name ?? "");
    setStudentClass(query.data.student_class ?? "");
    setBio(query.data.student_bio ?? "");
    setPhoto(query.data.student_photo ?? null);
  }, [query.data]);

  const save = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: name.trim() || null,
          student_class: studentClass.trim() || null,
          student_bio: bio.trim() || null,
          student_photo: photo,
        })
        .eq("user_id", userId);
      if (error) throw error;
      await Promise.all([
        client.invalidateQueries({ queryKey: ["student-profile-details", userId] }),
        client.invalidateQueries({ queryKey: ["profile"] }),
        client.invalidateQueries({ queryKey: ["classroom-profiles"] }),
      ]);
      toast.success("Profile details saved");
    } catch {
      toast.error("Profile details could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  if (query.isLoading) return <p className="text-sm text-muted-foreground">Loading profile…</p>;
  if (query.isError || !query.data)
    return <p className="text-sm text-destructive">Profile details are unavailable.</p>;
  return (
    <section className="card space-y-4 p-6">
      <h2 className="font-semibold text-foreground">Profile details</h2>
      {photo?.startsWith("data:image/jpeg;base64,") && (
        <img src={photo} alt="Your profile" className="size-20 rounded-full object-cover" />
      )}
      <label className="block text-sm">
        Profile photo
        <input
          className="mt-1 block w-full text-sm"
          type="file"
          accept="image/*"
          disabled={processing}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setProcessing(true);
            try {
              setPhoto(await resizePhoto(file));
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Image could not be read.");
            } finally {
              setProcessing(false);
            }
          }}
        />
      </label>
      {photo && (
        <button className="btn-outline" onClick={() => setPhoto(null)}>
          Remove photo
        </button>
      )}
      <label className="block text-sm">
        Display name
        <input
          className="input mt-1"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Class or year
        <input
          className="input mt-1"
          maxLength={100}
          value={studentClass}
          onChange={(e) => setStudentClass(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        About me
        <textarea
          className="input mt-1 min-h-20"
          maxLength={1000}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </label>
      <button className="btn-primary" disabled={saving || processing} onClick={() => void save()}>
        {saving ? "Saving…" : "Save profile details"}
      </button>
    </section>
  );
}
