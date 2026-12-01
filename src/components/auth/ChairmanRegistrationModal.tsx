import React, { useEffect, useState } from 'react';
import {
  Building2,
  User,
  Mail,
  Phone,
  Lock,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  MailCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ChairmanRegistrationFormData, SchoolRecord, AuthUser } from '../../types';
import {
  validateEmail,
  validatePhone,
  validatePinCode,
  validatePassword,
} from '../../services/authService';
import { mapFirebaseAuthError } from '../../services/firebaseAuthService';
import { soundEngine } from '../../utils/soundEngine';

interface ChairmanRegistrationModalProps {
  onBackToWelcome: () => void;
  onSuccessComplete: (school: SchoolRecord, user: AuthUser) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
  'Other State / UT',
];

const SCHOOL_TYPES = [
  'CBSE Affiliated Senior Secondary',
  'ICSE / ISC Affiliated School',
  'State Board Higher Secondary',
  'International Baccalaureate (IB) World School',
  'Engineering College & Polytechnic',
  'Higher Education Arts & Science College',
  'University Campus',
];

const CHAIRMAN_DESIGNATIONS = [
  'Founder & Chairman',
  'Managing Trustee & President',
  'Director & Head of Institution',
  'Secretary & Chief Executive',
  'Principal & Incident Commander',
];

export const ChairmanRegistrationModal: React.FC<ChairmanRegistrationModalProps> = ({
  onBackToWelcome,
  onSuccessComplete,
}) => {
  const {
    firebaseUser,
    registerChairmanSchool,
    signInWithGoogle,
    setActivePage,
  } = useApp();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const isVerifiedSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);

  const [formData, setFormData] = useState<ChairmanRegistrationFormData>({
    fullName: firebaseUser?.displayName || '',
    email: firebaseUser?.email || '',
    mobile: '',
    schoolName: '',
    schoolType: SCHOOL_TYPES[0],
    chairmanDesignation: CHAIRMAN_DESIGNATIONS[0],
    state: 'Tamil Nadu',
    district: '',
    city: '',
    fullAddress: '',
    pinCode: '',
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
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const [registeredResult, setRegisteredResult] = useState<{
    school: SchoolRecord;
    user: AuthUser;
  } | null>(null);

  const handleFieldChange = (field: keyof ChairmanRegistrationFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setSubmitError(null);
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    const fullName = formData.fullName.trim();
    const email = formData.email.trim();
    const mobile = formData.mobile.trim();

    if (!fullName) {
      errs.fullName = 'Full Name is required';
    } else if (fullName.length < 2) {
      errs.fullName = 'Full Name must be at least 2 characters';
    } else if (fullName.length > 100) {
      errs.fullName = 'Full Name cannot exceed 100 characters';
    }

    if (!email) {
      errs.email = 'Email Address is required';
    } else if (!validateEmail(email)) {
      errs.email = 'Please enter a valid email address';
    } else if (email.length > 160) {
      errs.email = 'Email Address cannot exceed 160 characters';
    }

    if (!mobile) {
      errs.mobile = 'Mobile Number is required';
    } else if (!validatePhone(mobile)) {
      errs.mobile = 'Please enter a valid 10-digit mobile number';
    } else if (mobile.length > 30) {
      errs.mobile = 'Mobile Number cannot exceed 30 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};
    const schoolName = formData.schoolName.trim();
    const schoolType = formData.schoolType.trim();
    const chairmanDesignation = formData.chairmanDesignation.trim();

    if (!schoolName) {
      errs.schoolName = 'School/College Name is required';
    } else if (schoolName.length < 2) {
      errs.schoolName = 'School/College Name must be at least 2 characters';
    } else if (schoolName.length > 140) {
      errs.schoolName = 'School/College Name cannot exceed 140 characters';
    }

    if (!schoolType || schoolType.length < 2 || schoolType.length > 120) {
      errs.schoolType = 'Please select a valid school type (2–120 characters)';
    }

    if (
      !chairmanDesignation ||
      chairmanDesignation.length < 2 ||
      chairmanDesignation.length > 120
    ) {
      errs.chairmanDesignation = 'Please select a valid designation (2–120 characters)';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep3 = (): boolean => {
    const errs: Record<string, string> = {};
    const state = formData.state.trim();
    const district = formData.district.trim();
    const city = formData.city.trim();
    const fullAddress = formData.fullAddress.trim();

    if (!state || state.length < 2 || state.length > 100) {
      errs.state = 'Please select a valid State / UT (at least 2 characters)';
    }

    if (!district) {
      errs.district = 'District is required';
    } else if (district.length > 100) {
      errs.district = 'District cannot exceed 100 characters';
    }

    if (!city) {
      errs.city = 'City or Town is required';
    } else if (city.length > 100) {
      errs.city = 'City or Town cannot exceed 100 characters';
    }

    if (!fullAddress) {
      errs.fullAddress = 'Full School Address is required';
    } else if (fullAddress.length < 2) {
      errs.fullAddress = 'Full School Address must be at least 2 characters';
    } else if (fullAddress.length > 300) {
      errs.fullAddress = 'Full School Address cannot exceed 300 characters';
    }

    if (!formData.pinCode.trim()) {
      errs.pinCode = 'PIN Code is required';
    } else if (!validatePinCode(formData.pinCode)) {
      errs.pinCode = 'PIN Code must be a 6-digit number';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep4 = (): boolean => {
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

  const handleNext = () => {
    soundEngine.playTick();
    setSubmitError(null);
    if (currentStep === 1 && !validateStep1()) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep === 3 && !validateStep3()) return;
    if (currentStep === 4 && !validateStep4()) return;

    setCurrentStep((prev) => Math.min(prev + 1, 5));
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

  const handleGoogleConnectInStep4 = async () => {
    setSubmitError(null);
    setIsSubmitting(true);
    const res = await signInWithGoogle();
    setIsSubmitting(false);
    if (!res.success && res.message) {
      setSubmitError(res.message);
    }
  };

  const handleSubmitRegistration = async () => {
    setSubmitError(null);
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }
    if (!validateStep2()) {
      setCurrentStep(2);
      return;
    }
    if (!validateStep3()) {
      setCurrentStep(3);
      return;
    }
    if (!validateStep4()) {
      setCurrentStep(4);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerChairmanSchool(formData);
      if (res.status === 'SCHOOL_CREATED' && res.school && res.user) {
        setRegisteredResult({ school: res.school, user: res.user });
        setCurrentStep(6);
      }
      // If EMAIL_VERIFICATION_SENT, AppContext transitions to AuthGateScreen
    } catch (error) {
      setSubmitError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = (code: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedCode(true);
    soundEngine.playSuccessChord();
    setTimeout(() => setCopiedCode(false), 3000);
  };

  const stepsList = [
    { number: 1, title: 'Personal Info' },
    { number: 2, title: 'School Profile' },
    { number: 3, title: 'Location & PIN' },
    { number: 4, title: 'Firebase Security' },
    { number: 5, title: 'Review & Submit' },
  ];

  const inputBaseClass =
    'w-full min-h-[48px] bg-white rounded-2xl text-base sm:text-sm text-[#0F2454] placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-white/35 transition-all';

  return (
    <div className="space-y-5 max-w-xl mx-auto">
      {currentStep === 6 && registeredResult ? (
        <div className="rounded-3xl bg-white/15 border border-white/30 backdrop-blur-md p-5 sm:p-8 shadow-xl space-y-6 text-center animate-in zoom-in-95">
          <div className="w-16 h-16 rounded-2xl bg-white text-[#0D2B82] mx-auto flex items-center justify-center shadow-lg">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-100">
              Registration Successful · Institution Active
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              {registeredResult.school.name} is Registered!
            </h2>
            <p className="text-xs sm:text-sm text-sky-50 leading-relaxed">
              Your official institutional profile has been configured under Chairman{' '}
              <strong className="text-white">{registeredResult.user.fullName}</strong>.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md mx-auto space-y-3 shadow-lg text-[#0F2454]">
            <span className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider block">
              Unique School Code for Teachers
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-[#0D2B82] tracking-wider break-all">
              {registeredResult.school.code}
            </div>

            <button
              type="button"
              onClick={() => handleCopyCode(registeredResult.school.code)}
              className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Copied to Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copy School Code to Share</span>
                </>
              )}
            </button>

            <p className="text-xs text-slate-600 text-left pt-2 border-t border-slate-200 leading-relaxed">
              Share this code with your faculty and floor marshals so they can join your institution and await your approval.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onSuccessComplete(registeredResult.school, registeredResult.user);
                setActivePage('dashboard');
              }}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-white hover:bg-sky-50 text-[#0D2B82] font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              <span>Enter Chairman Command Center</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Header & 5-Step Progress Indicator */}
          <div className="rounded-2xl bg-white/12 border border-white/25 backdrop-blur-sm p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white text-[#0D2B82] flex items-center justify-center font-black text-sm shadow-sm shrink-0">
                  {currentStep}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-white leading-tight">
                    Chairman Registration · Step {currentStep} of 5
                  </h3>
                  <p className="text-xs text-sky-100 font-medium mt-0.5 truncate">
                    {stepsList[currentStep - 1]?.title}
                  </p>
                </div>
              </div>
            </div>

            {/* 5-Step Progress Track */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2 text-center select-none">
              {stepsList.map((st) => {
                const isCompleted = currentStep > st.number;
                const isCurrent = currentStep === st.number;

                return (
                  <div key={st.number} className="space-y-1.5 flex flex-col items-center">
                    <div className="w-full flex items-center gap-1">
                      <div
                        className={`h-2 w-full rounded-full transition-all ${
                          isCompleted
                            ? 'bg-white'
                            : isCurrent
                            ? 'bg-[#0D2B82] ring-2 ring-white/80'
                            : 'bg-white/25'
                        }`}
                      />
                    </div>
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
                <strong className="text-sm block">Step 1: Personal Info</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Enter your official contact credentials as the designated school incident commander.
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
                      placeholder="e.g. Dr. Ramesh Sharma"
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
                    Official Email Address <span className="text-sky-100">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={formData.email}
                      disabled={isVerifiedSignedIn}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="e.g. chairman@school.edu.in"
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
                      placeholder="e.g. +91 98450 11223"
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

          {/* STEP 2: School Profile */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 2: School Profile</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Specify the official recognized name, educational board/type, and your designation.
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    School / College Name <span className="text-sky-100">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#1D4ED8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={formData.schoolName}
                      onChange={(e) => handleFieldChange('schoolName', e.target.value)}
                      placeholder="e.g. Model Public Senior Secondary School"
                      className={`${inputBaseClass} pl-11 pr-4 py-3 ${
                        errors.schoolName
                          ? 'border-2 border-red-500'
                          : 'border border-white/80'
                      }`}
                    />
                  </div>
                  {errors.schoolName && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.schoolName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    School / College Type <span className="text-sky-100">*</span>
                  </label>
                  <select
                    value={formData.schoolType}
                    onChange={(e) => handleFieldChange('schoolType', e.target.value)}
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.schoolType
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  >
                    {SCHOOL_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  {errors.schoolType && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.schoolType}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    Chairman Designation <span className="text-sky-100">*</span>
                  </label>
                  <select
                    value={formData.chairmanDesignation}
                    onChange={(e) => handleFieldChange('chairmanDesignation', e.target.value)}
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.chairmanDesignation
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  >
                    {CHAIRMAN_DESIGNATIONS.map((desig) => (
                      <option key={desig} value={desig}>
                        {desig}
                      </option>
                    ))}
                  </select>
                  {errors.chairmanDesignation && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.chairmanDesignation}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Location & PIN */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 3: Location &amp; PIN</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Required for emergency municipal response routing and local disaster alerts.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    State / UT <span className="text-sky-100">*</span>
                  </label>
                  <select
                    value={formData.state}
                    onChange={(e) => handleFieldChange('state', e.target.value)}
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.state
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {errors.state && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.state}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    District <span className="text-sky-100">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.district}
                    onChange={(e) => handleFieldChange('district', e.target.value)}
                    placeholder="e.g. Vellore"
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.district
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  />
                  {errors.district && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.district}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    City / Town <span className="text-sky-100">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => handleFieldChange('city', e.target.value)}
                    placeholder="e.g. Katpadi"
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.city
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  />
                  {errors.city && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.city}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                    PIN Code <span className="text-sky-100">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    inputMode="numeric"
                    value={formData.pinCode}
                    onChange={(e) => handleFieldChange('pinCode', e.target.value)}
                    placeholder="6-digit PIN (e.g. 632059)"
                    className={`${inputBaseClass} px-4 py-3 ${
                      errors.pinCode
                        ? 'border-2 border-red-500'
                        : 'border border-white/80'
                    }`}
                  />
                  {errors.pinCode && (
                    <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                      {errors.pinCode}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                  Full School Address <span className="text-sky-100">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.fullAddress}
                  onChange={(e) => handleFieldChange('fullAddress', e.target.value)}
                  placeholder="Street, Landmark, Gate Number, Campus Sector..."
                  className={`w-full bg-white rounded-2xl p-3.5 text-base sm:text-sm text-[#0F2454] placeholder-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-white/35 transition-all ${
                    errors.fullAddress
                      ? 'border-2 border-red-500'
                      : 'border border-white/80'
                  }`}
                />
                {errors.fullAddress && (
                  <p className="inline-flex items-center gap-1 bg-white text-red-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg mt-1.5 shadow-xs">
                    {errors.fullAddress}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Firebase Security */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 4: Firebase Security</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Create a strong password or sign in with Google. School creation in Firestore completes only after email verification.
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
                        <div className="font-bold text-white">Real Email Verification Enforced</div>
                        <p className="text-[11px] text-sky-50 mt-0.5 leading-relaxed">
                          When you submit on Step 5, Firebase will send a verification link to{' '}
                          <strong className="break-all">{formData.email}</strong>. Once verified, your school profile and unique School Code are created atomically in Firestore.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleConnectInStep4}
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl bg-white hover:bg-sky-50 text-[#0F2454] text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Or Verify Instantly with Google Sign-In
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STEP 5: Review & Submit */}
          {currentStep === 5 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 bg-white/15 border border-white/25 rounded-2xl text-xs text-white">
                <strong className="text-sm block">Step 5: Review &amp; Submit</strong>
                <p className="text-xs text-sky-50 mt-0.5 leading-relaxed">
                  Confirm all details below before creating your Firebase Chairman account and school record.
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 space-y-3 divide-y divide-slate-200 text-xs text-[#0F2454] shadow-lg">
                <div className="pb-1">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Administrator
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">{formData.fullName}</div>
                  <div className="text-slate-600 text-xs break-all">
                    {formData.email} · {formData.mobile}
                  </div>
                </div>

                <div className="pt-2.5">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Institution
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">
                    {formData.schoolName}
                  </div>
                  <div className="text-slate-600 text-xs">
                    {formData.schoolType} ({formData.chairmanDesignation})
                  </div>
                </div>

                <div className="pt-2.5">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Location
                  </div>
                  <div className="text-slate-800 text-xs font-medium mt-0.5">
                    {formData.fullAddress}
                  </div>
                  <div className="text-slate-600 text-xs">
                    {formData.city}, {formData.district}, {formData.state} - {formData.pinCode}
                  </div>
                </div>

                <div className="pt-2.5">
                  <div className="text-[11px] font-bold text-[#1D4ED8] uppercase tracking-wider">
                    Security Enforcement
                  </div>
                  <div className="text-[#0D2B82] font-semibold text-xs mt-0.5">
                    {isVerifiedSignedIn
                      ? 'Email verified — ready to write Firestore school atomically'
                      : 'Verification email will be sent before school activation'}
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

            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-950/30 transition-all active:scale-[0.99] cursor-pointer"
              >
                <span>Continue to Step {currentStep + 1}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitRegistration}
                className="w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-2xl bg-[#0D2B82] hover:bg-[#092166] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-950/30 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>Submit Registration &amp; Generate Code</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
