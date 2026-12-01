import React, { useEffect, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  School,
  Lock,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Search,
  MapPin,
  AlertCircle,
  Loader2,
  MailCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TeacherRegistrationFormData, TeacherApprovalRequest, AuthUser } from '../../types';
import {
  validateEmail,
  validatePhone,
  validatePassword,
} from '../../services/authService';
import {
  isValidSchoolCodeFormat,
  lookupPublicSchoolDirectory,
  mapFirebaseAuthError,
  normalizeSchoolCode,
  type PublicSchoolDirectoryRecord,
} from '../../services/firebaseAuthService';
import { soundEngine } from '../../utils/soundEngine';

interface TeacherRegistrationModalProps {
  onBackToWelcome: () => void;
  onSuccessComplete: (request: TeacherApprovalRequest, user: AuthUser) => void;
}

export const TeacherRegistrationModal: React.FC<TeacherRegistrationModalProps> = ({
  onBackToWelcome,
  onSuccessComplete,
}) => {
  const {
    firebaseUser,
    registerTeacherRequest,
    signInWithGoogle,
    logoutUser,
  } = useApp();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const isVerifiedSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);

  const [formData, setFormData] = useState<TeacherRegistrationFormData>({
    fullName: firebaseUser?.displayName || '',
    email: firebaseUser?.email || '',
    mobile: '',
    schoolCode: '',
    subject: '',
    assignedLocation: '',
    password: '',
    confirmPassword: '',
    otp: '',
  });

  useEffect(() => {
    if (firebaseUser) {
      setFormData((prev) => ({
        ...prev,
        email: firebaseUser.email || prev.email,
        fullName: prev.fullName || firebaseUser.displayName || '',
      }));
    }
  }, [firebaseUser]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLookingUpSchool, setIsLookingUpSchool] = useState<boolean>(false);
  const [verifiedSchool, setVerifiedSchool] = useState<PublicSchoolDirectoryRecord | null>(null);

  const [submissionResult, setSubmissionResult] = useState<{
    request: TeacherApprovalRequest;
    user: AuthUser;
  } | null>(null);

  const handleFieldChange = (field: keyof TeacherRegistrationFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setSubmitError(null);
    if (field === 'schoolCode') {
      setVerifiedSchool(null);
    }
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Live directory lookup when signed in and verified
  const handleVerifySchoolCodeNow = async () => {
    const normalized = normalizeSchoolCode(formData.schoolCode);
    if (!isValidSchoolCodeFormat(normalized)) {
      setErrors((prev) => ({
        ...prev,
        schoolCode: 'Enter a valid School Code (e.g. MPS-DEL-1102).',
      }));
      return;
    }
    if (!isVerifiedSignedIn) {
      return;
    }
    setIsLookingUpSchool(true);
    setSubmitError(null);
    try {
      const found = await lookupPublicSchoolDirectory(normalized);
      if (!found || !found.active) {
        setErrors((prev) => ({
          ...prev,
          schoolCode: `No active school found for Code "${normalized}". Verify with your Chairman.`,
        }));
        setVerifiedSchool(null);
      } else {
        setVerifiedSchool(found);
      }
    } catch (error) {
      setSubmitError(mapFirebaseAuthError(error));
    } finally {
      setIsLookingUpSchool(false);
    }
  };

  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.fullName.trim()) errs.fullName = 'Full Name is required';
    if (!formData.email.trim()) {
      errs.email = 'Email Address is required';
    } else if (!validateEmail(formData.email)) {
      errs.email = 'Please enter a valid email address';
    }
    if (!formData.mobile.trim()) {
      errs.mobile = 'Mobile Number is required';
    } else if (!validatePhone(formData.mobile)) {
      errs.mobile = 'Please enter a valid 10-digit mobile number';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = async (): Promise<boolean> => {
    const normalized = normalizeSchoolCode(formData.schoolCode);
    const errs: Record<string, string> = {};
    if (!normalized) {
      errs.schoolCode = 'Please enter the School Code provided by your Chairman';
    } else if (!isValidSchoolCodeFormat(normalized)) {
      errs.schoolCode = 'School Code must be 3-32 uppercase letters, numbers, or hyphens';
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return false;
    }

    // If user is already verified in Firebase, verify code against Firestore schoolDirectory right now
    if (isVerifiedSignedIn && !verifiedSchool) {
      setIsLookingUpSchool(true);
      try {
        const found = await lookupPublicSchoolDirectory(normalized);
        if (!found || !found.active) {
          setErrors({
            schoolCode: `No active school registered for "${normalized}". Ask your Chairman to verify the code.`,
          });
          return false;
        }
        setVerifiedSchool(found);
      } catch (error) {
        setSubmitError(mapFirebaseAuthError(error));
        return false;
      } finally {
        setIsLookingUpSchool(false);
      }
    }

    setErrors({});
    return true;
  };

  const validateStep3 = (): boolean => {
    if (isVerifiedSignedIn) {
      setErrors({});
      return true;
    }
    const errs: Record<string, string> = {};
    const passCheck = validatePassword(formData.password);
    if (!formData.password) {
      errs.password = 'Password is required';
    } else if (!passCheck.isValid) {
      errs.password = passCheck.message || 'Password too short';
    }
    if (formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = async () => {
    soundEngine.playTick();
    setSubmitError(null);
    if (currentStep === 1 && !validateStep1()) return;
    if (currentStep === 2 && !(await validateStep2())) return;
    if (currentStep === 3 && !validateStep3()) return;

    setCurrentStep((prev) => Math.min(prev + 1, 4));
  };

  const handleBack = () => {
    soundEngine.playTick();
    setErrors({});
    setSubmitError(null);
    if (currentStep === 1) {
      onBackToWelcome();
    } else {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleGoogleConnect = async () => {
    setSubmitError(null);
    setIsSubmitting(true);
    const res = await signInWithGoogle();
    setIsSubmitting(false);
    if (!res.success && res.message) {
      setSubmitError(res.message);
    }
  };

  const handleSubmitApprovalRequest = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await registerTeacherRequest(formData);
      if (res.status === 'REQUEST_SUBMITTED' && res.request && res.user) {
        setSubmissionResult({ request: res.request, user: res.user });
        soundEngine.playSuccessChord();
      }
    } catch (error) {
      setSubmitError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepsList = [
    { number: 1, title: 'Personal Info' },
    { number: 2, title: 'School Code' },
    { number: 3, title: 'Firebase Security' },
    { number: 4, title: 'Chairman Approval' },
  ];

  const inputBaseClass =
    'w-full min-h-[48px] bg-white rounded-2xl text-base sm:text-sm text-[#0F2454] placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-white/35 transition-all';

  return (
    <div className="space-y-5 max-w-xl mx-auto">
      {submissionResult ? (
        <div className="rounded-3xl bg-white/15 border border-white/30 backdrop-blur-md p-5 sm:p-8 shadow-xl space-y-6 text-center animate-in zoom-in-95">
          <div className="w-16 h-16 rounded-2xl bg-white text-[#0D2B82] mx-auto flex items-center justify-center shadow-lg">
            <Clock className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-100">
              Registration Submitted · Pending Chairman Approval
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              Request Sent to School Chairman
            </h2>
            <p className="text-xs sm:text-sm text-sky-50 leading-relaxed">
              Your verified teacher request for{' '}
              <strong className="text-white">{submissionResult.request.schoolName}</strong> is now queued in Firestore for Chairman approval.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 max-w-md mx-auto text-left space-y-3 text-xs text-[#0F2454] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-medium">Teacher Name</span>
              <span className="text-slate-900 font-bold break-words">
                {submissionResult.request.fullName}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-medium">School Code</span>
              <span className="font-mono text-[#0D2B82] font-bold break-all">
                {submissionResult.request.schoolCode}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">Current Authorization</span>
              <span className="font-bold text-[#0D2B82]">PENDING APPROVAL</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSuccessComplete(submissionResult.request, submissionResult.user)}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white font-bold text-xs sm:text-sm shadow-lg transition-colors cursor-pointer"
            >
              Continue to Approval Status Screen
            </button>

            <button
              type="button"
              onClick={() => void logoutUser()}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/35 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Header & 4-Step Progress Indicator */}
          <div className="rounded-2xl bg-white/12 border border-white/25 backdrop-blur-sm p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white text-[#0D2B82] flex items-center justify-center font-black text-sm shadow-sm shrink-0">
                  {currentStep}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-white leading-tight">
                    Teacher Registration · Step {currentStep} of 4
                  </h3>
                  <p className="text-xs text-sky-100 font-medium mt-0.5 truncate">
                    {stepsList[currentStep - 1]?.title}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center select-none">
              {stepsList.map((st) => {
                const isCompleted = currentStep > st.number;
                const isCurrent = currentStep === st.number;

                return (
                  <div key={st.number} className="space-y-1.5 flex flex-col items-center">
                    <div
                      className={`h-2 w-full rounded-full transition-all ${
                        isCompleted
                          ? 'bg-white'
                          : isCurrent
                          ? 'bg-[#0D2B82] ring-2 ring-white/80'
                          : 'bg-white/25'
                      }`}
                    />
                    <div className="flex items-center justify-center gap-1 min-w-0 w-full">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          isCompleted
                            ? 'bg-white text-[#0D2B82]'
                            : isCurrent
                            ? 'bg-[#0D2B82] text-white ring-2 ring-white'
                            : 'bg-white/20 text-white/80'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3 h-3" /> : st.number}
                      </span>
                      <span
                        className={`text-[10px] font-bold truncate hidden sm:inline ${
                          isCurrent || isCompleted ? 'text-white' : 'text-white/75'
                        }`}
                      >
                        {st.title}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3.5 bg-white border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-start gap-2.5 shadow-sm"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{submitError}</span>
            </div>
          )}

          {/* STEP 1: Personal Info */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 1: Teacher Contact Credentials</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Enter your official faculty contact details to receive emergency broadcasts after Chairman approval.
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Full Name <span className="text-sky-100">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      placeholder="e.g. Mrs. Priya Nair"
                      className={`${inputBaseClass} pl-11 pr-4 py-3 ${
                        errors.fullName
                          ? 'border-2 border-red-500'
                          : 'border border-white/80'
                      }`}
                    />
                  </div>
                  {errors.fullName && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Email Address <span className="text-sky-100">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={formData.email}
                      disabled={isVerifiedSignedIn}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="e.g. priya.nair@school.ac.in"
                      className={`${inputBaseClass} pl-11 pr-4 py-3 disabled:bg-sky-50/90 disabled:text-slate-600 ${
                        errors.email
                          ? 'border-2 border-red-500'
                          : 'border border-white/80'
                      }`}
                    />
                  </div>
                  {errors.email && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Mobile Number <span className="text-sky-100">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={formData.mobile}
                      onChange={(e) => handleFieldChange('mobile', e.target.value)}
                      placeholder="e.g. +91 98450 12345"
                      className={`${inputBaseClass} pl-11 pr-4 py-3 ${
                        errors.mobile
                          ? 'border-2 border-red-500'
                          : 'border border-white/80'
                      }`}
                    />
                  </div>
                  {errors.mobile && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.mobile}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Enter School Code */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 2: Connect to School via Code</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Enter the unique School Code provided by your school Chairman.
                </p>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                  School Code <span className="text-sky-100">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <School className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={formData.schoolCode}
                      onChange={(e) => handleFieldChange('schoolCode', e.target.value.toUpperCase())}
                      placeholder="e.g. MPS-DEL-1102"
                      className={`${inputBaseClass} pl-11 pr-4 py-3 font-mono font-bold uppercase ${
                        errors.schoolCode
                          ? 'border-2 border-red-500'
                          : 'border border-white/80'
                      }`}
                    />
                  </div>
                  {isVerifiedSignedIn && (
                    <button
                      type="button"
                      disabled={isLookingUpSchool}
                      onClick={handleVerifySchoolCodeNow}
                      className="w-full sm:w-auto min-h-[48px] px-4 py-3 bg-[#0D2B82] hover:bg-[#092166] rounded-2xl text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 shadow-md cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {isLookingUpSchool ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      <span>Verify Code</span>
                    </button>
                  )}
                </div>
                {errors.schoolCode && (
                  <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                    {errors.schoolCode}
                  </p>
                )}
              </div>

              {verifiedSchool ? (
                <div className="bg-white rounded-2xl p-4 space-y-2 shadow-lg text-[#0F2454] animate-in zoom-in-95">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0D2B82] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#1638B5] shrink-0" />
                      <span>Verified School Found in Firestore</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-[#1D4ED8]">
                      {verifiedSchool.schoolCode}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {verifiedSchool.schoolName}
                  </h4>
                  {(verifiedSchool.city || verifiedSchool.state) && (
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <span>
                        {[verifiedSchool.city, verifiedSchool.district, verifiedSchool.state]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-sky-50 leading-relaxed">
                  {isVerifiedSignedIn
                    ? 'Tap "Verify Code" or Continue to validate this School Code against Firestore.'
                    : 'Your School Code will be verified against Cloud Firestore once your Firebase email account is verified in the next step.'}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Subject / Department
                  </label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => handleFieldChange('subject', e.target.value)}
                    placeholder="e.g. Senior Physics / Mathematics"
                    className={`${inputBaseClass} px-4 py-3 border border-white/80`}
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Assigned Campus Wing / Room
                  </label>
                  <input
                    type="text"
                    value={formData.assignedLocation}
                    onChange={(e) => handleFieldChange('assignedLocation', e.target.value)}
                    placeholder="e.g. Block A - Room 204"
                    className={`${inputBaseClass} px-4 py-3 border border-white/80`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Firebase Security & Email Verification */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 3: Firebase Security &amp; Verification</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Create your login password or verify with Google before transmitting your Teacher approval request.
                </p>
              </div>

              {isVerifiedSignedIn ? (
                <div className="p-4 rounded-2xl bg-white border border-white/80 text-xs text-[#0F2454] flex items-center gap-3 shadow-md">
                  <ShieldCheck className="w-6 h-6 text-[#0D2B82] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#0D2B82]">
                      Verified Firebase Account Connected
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 break-all">
                      Signed in as <strong>{firebaseUser?.email}</strong>. Proceed to Review &amp; Submit.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                        Create Password <span className="text-sky-100">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          value={formData.password}
                          onChange={(e) => handleFieldChange('password', e.target.value)}
                          placeholder="Minimum 6 characters"
                          className={`${inputBaseClass} pl-11 pr-4 py-3 ${
                            errors.password
                              ? 'border-2 border-red-500'
                              : 'border border-white/80'
                          }`}
                        />
                      </div>
                      {errors.password && (
                        <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                          {errors.password}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                        Confirm Password <span className="text-sky-100">*</span>
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          value={formData.confirmPassword}
                          onChange={(e) => handleFieldChange('confirmPassword', e.target.value)}
                          placeholder="Re-enter password"
                          className={`${inputBaseClass} pl-11 pr-4 py-3 ${
                            errors.confirmPassword
                              ? 'border-2 border-red-500'
                              : 'border border-white/80'
                          }`}
                        />
                      </div>
                      {errors.confirmPassword && (
                        <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                          {errors.confirmPassword}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-white/15 border border-white/25 rounded-2xl p-4 space-y-3">
                    <div className="flex items-start gap-2.5 text-xs text-white">
                      <MailCheck className="w-4 h-4 text-sky-100 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white">Real Email Verification Required</div>
                        <p className="text-[11px] text-sky-50 mt-0.5 leading-relaxed">
                          Firebase will send a verification link to{' '}
                          <strong className="break-all">{formData.email}</strong>. After verifying your email, your join request is created with <strong>PENDING</strong> status until approved by your Chairman.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleConnect}
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-white hover:bg-sky-50 text-[#0F2454] text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Or Verify Instantly with Google Sign-In
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STEP 4: Review & Submit */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">
                  Step 4: Submit Registration Request for Chairman Approval
                </strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Your account will remain PENDING until verified and approved by your school Chairman.
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 space-y-3 divide-y divide-slate-200 text-xs text-[#0F2454] shadow-lg">
                <div className="pb-1">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Applicant Details
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">{formData.fullName}</div>
                  <div className="text-slate-600 text-xs break-all">
                    {formData.email} · {formData.mobile}
                  </div>
                </div>

                <div className="pt-2.5">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Target Institution
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">
                    {verifiedSchool?.schoolName || 'School Code: ' + formData.schoolCode}
                  </div>
                  <div className="text-slate-600 text-xs">
                    Code:{' '}
                    <strong className="font-mono text-[#0D2B82] break-all">
                      {formData.schoolCode}
                    </strong>
                  </div>
                </div>

                {(formData.subject || formData.assignedLocation) && (
                  <div className="pt-2.5">
                    <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                      Assignment
                    </div>
                    <div className="text-slate-800 font-medium text-xs mt-0.5">
                      {formData.subject || 'Faculty Member'}
                    </div>
                    {formData.assignedLocation && (
                      <div className="text-slate-600 text-xs">
                        Assigned Wing: {formData.assignedLocation}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                      Approval Workflow
                    </div>
                    <div className="text-[#0D2B82] font-semibold text-xs mt-0.5">
                      Queued as PENDING until Chairman Approval · Firestore Enforced
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ACTIONS */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-4 border-t border-white/25">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleBack}
              className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/35 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{currentStep === 1 ? 'Cancel & Return' : 'Previous'}</span>
            </button>

            {currentStep < 4 ? (
              <button
                type="button"
                disabled={isLookingUpSchool}
                onClick={() => void handleNext()}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-950/30 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                <span>Continue to Step {currentStep + 1}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitApprovalRequest}
                className="w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-950/30 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>Submit Request for Chairman Approval</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
