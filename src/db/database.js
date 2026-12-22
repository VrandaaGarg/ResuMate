import { auth, loadFirestore } from "../firebase";
import { adaptOriginalSettings, normalizeSettings, templates } from "../utils/portrait.js";

// Firestore downloads on first use. The account is fixed before that wait, and nothing runs
// if someone else signed in meanwhile, so data never lands in (or comes from) another account.
const firestoreFor = async (user) => {
  const firestore = await loadFirestore();
  if (auth.currentUser?.uid !== user.uid) {
    throw new Error("You switched accounts while this was running. Please try again.");
  }
  return firestore;
};

// expectedUid: the account a slow operation (like AI parsing) started for. If the user switched
// accounts meanwhile, nothing is written, so one person's résumé never lands in another's account.
export const createResume = async (resumeData, { expectedUid, expectedImageUrl } = {}) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to save a resume.");
  const { db, doc, runTransaction, serverTimestamp } = await firestoreFor(user);
  if (expectedUid && user.uid !== expectedUid) {
    throw new Error("You switched accounts while this was running. Please try again.");
  }

  const resumeRef = doc(db, "users", user.uid, "resume", "data");
  await runTransaction(db, async (transaction) => {
    const previous = (await transaction.get(resumeRef)).data();
    if (auth.currentUser?.uid !== user.uid) throw new Error("Account changed. Sign in again to save.");
    if (expectedImageUrl !== undefined && (previous?.imgUrl ?? "") !== expectedImageUrl) {
      throw new Error("The resume image changed in another tab. Reload before saving.");
    }
    // Imports supply text only. An explicit empty imgUrl in the form means remove.
    transaction.set(resumeRef, {
      ...resumeData,
      imgUrl: resumeData.imgUrl ?? previous?.imgUrl ?? "",
      gmail: user.email,
      createdOn: previous?.createdOn ?? serverTimestamp(),
      updatedOn: serverTimestamp(),
    });
  });
  if (auth.currentUser?.uid !== user.uid) throw new Error("Account changed. Sign in again to view this resume.");
};

export const getResumeData = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const resumeRef = doc(db, "users", user.uid, "resume", "data");
  const snapshot = await getDoc(resumeRef);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editClassicSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "classicSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getClassicSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "classicSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editSidebarSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "sidebarSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getSidebarSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "sidebarSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editStandardSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "standardSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getStandardSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "standardSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

// File upload management functions
// `id` is the Cloudinary file ID; links are created on demand because résumés are private.
export const saveUploadedFile = async (fileData) => {
  const user = auth.currentUser;
  // The file belongs to the account that uploaded it; never attach it to whoever is signed in now.
  if (!user || user.uid !== fileData.userId) {
    throw new Error("You were signed out during the upload. Please sign in and upload again.");
  }
  const { db, doc, setDoc, arrayUnion } = await firestoreFor(user);

  const entry = {
    id: fileData.fileId,
    fileName: fileData.fileName,
    uploadedAt: fileData.uploadedAt,
    fileSize: fileData.fileSize,
    fileType: fileData.fileType,
    userId: user.uid,
  };
  // One atomic write, so two first uploads at once can't overwrite each other.
  await setDoc(doc(db, "users", user.uid), { uploadedResumes: arrayUnion(entry) }, { merge: true });
};

// Delete uploaded resume
export const deleteUploadedResume = async (resumeId) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, getDoc, updateDoc, arrayRemove } = await firestoreFor(user);

  try {
    // Get current user data
    const userRef = doc(db, "users", user.uid);
    const userDoc = await getDoc(userRef);

    if (userDoc.exists()) {
      const userData = userDoc.data();
      const uploadedResumes = userData.uploadedResumes || [];

      // Find and remove the resume
      const resumeToDelete = uploadedResumes.find(
        (resume) => resume.id === resumeId
      );
      if (resumeToDelete) {
        await updateDoc(userRef, {
          uploadedResumes: arrayRemove(resumeToDelete),
        });
      }
    }
  } catch (error) {
    console.error("Error deleting uploaded resume:", error);
    throw error;
  }
};

function photoOwner(expectedUid) {
  const user = auth.currentUser;
  if (!user || user.uid !== expectedUid) throw new Error("Account changed. Sign in again to manage photos.");
  return user;
}

export async function updateUserProfileImage(imgUrl, expectedUid) {
  const user = photoOwner(expectedUid);
  const { db, doc, runTransaction, serverTimestamp } = await firestoreFor(user);
  const ref = doc(db, "users", user.uid);
  return runTransaction(db, async (transaction) => {
    const previous = await transaction.get(ref);
    photoOwner(expectedUid);
    transaction.set(ref, {
      imgUrl, updatedAt: serverTimestamp(),
      ...(previous.exists() ? {} : { createdAt: serverTimestamp() }),
    }, { merge: true });
    return previous.data()?.imgUrl ?? null;
  });
}

// Store settings beside the profile, outside the resume replaced by an import.
export async function getPortraitData(templateId, expectedUid) {
  const user = photoOwner(expectedUid);
  const { db, doc, getDoc } = await firestoreFor(user);
  const profile = (await getDoc(doc(db, "users", user.uid))).data();
  photoOwner(expectedUid);
  const saved = profile?.photoTemplateSettings?.[templateId];
  let settings = normalizeSettings(templateId, saved);
  if (!saved && templates.some((entry) => entry.original && entry.id === templateId)) {
    const old = (await getDoc(doc(db, "users", user.uid, `${templateId}Settings`, "data"))).data();
    photoOwner(expectedUid);
    if (old) settings = adaptOriginalSettings(templateId, old);
  }
  return {
    settings,
    revision: saved?.revision ?? 0,
    profileUrl: profile?.imgUrl || "",
  };
}

export async function savePortraitSettings(templateId, settings, revision, expectedUid) {
  const user = photoOwner(expectedUid);
  const entry = normalizeSettings(templateId, settings);
  const { db, doc, runTransaction } = await firestoreFor(user);
  const ref = doc(db, "users", user.uid);
  await runTransaction(db, async (transaction) => {
    const profile = (await transaction.get(ref)).data();
    photoOwner(expectedUid);
    const current = profile?.photoTemplateSettings?.[templateId];
    if ((current?.revision ?? 0) !== revision) {
      throw new Error("This template changed in another tab. Reload before saving.");
    }
    transaction.set(ref, {
      photoTemplateSettings: { [templateId]: { ...entry, revision: revision + 1 } },
    }, { merge: true });
  });
}

export const getSavedPhotoUrls = async (expectedUid) => {
  const user = photoOwner(expectedUid);
  const { db, doc, getDocFromServer } = await firestoreFor(user);
  const [profile, resume] = await Promise.all([
    getDocFromServer(doc(db, "users", user.uid)),
    getDocFromServer(doc(db, "users", user.uid, "resume", "data")),
  ]);
  photoOwner(expectedUid);
  const data = profile.data();
  return [data?.imgUrl, resume.data()?.imgUrl, ...Object.values(data?.photoTemplateSettings ?? {}).map((s) => s?.customImageUrl)];
};

// Profile photos and uploaded files share one document, including changes from other tabs.
export function watchProfile(uid, onChange, onError) {
  let stopped = false;
  let unsubscribe;
  const current = () => !stopped && auth.currentUser?.uid === uid;
  const fail = (error) => {
    if (current()) onError(error);
  };
  loadFirestore().then(({ db, doc, onSnapshot }) => {
    if (!current()) return;
    unsubscribe = onSnapshot(doc(db, "users", uid), (snapshot) => {
      if (!current()) return;
      const { imgUrl, uploadedResumes } = snapshot.data() ?? {};
      onChange({
        photo: typeof imgUrl === "string" ? imgUrl : "",
        uploads: Array.isArray(uploadedResumes) ? uploadedResumes : [],
      });
    }, fail);
  }).catch(fail);
  return () => {
    stopped = true;
    unsubscribe?.();
  };
}
