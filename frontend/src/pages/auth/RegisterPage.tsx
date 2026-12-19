import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  HardHat,
  Info,
  Tractor,
  User as UserIcon,
} from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import { FormInput } from '@/components/forms/FormInput';
import { useAuth } from '@/context/AuthContext';
import { useToastContext } from '@/context/ToastContext';
import type { ApiError, PublicRegistrableRole } from '@/types';
import {
  isStrongEnoughPassword,
  isValidEmail,
  isValidPhone,
  type ValidationErrors,
} from '@/utils/validation';
import { cn } from '@/utils/cn';

/**
 * PUBLIC REGISTRATION — FARMER, OPERATOR, AND OWNER ONLY.
 * Admin self-registration is intentionally unavailable and blocked in AuthContext as well.
 * Successful registration ALWAYS redirects to /login (never opens a dashboard directly).
 */
const REGISTRABLE_ROLES: Array<{
  role: PublicRegistrableRole;
  label: string;
  description: string;
  icon: typeof UserIcon;
}> = [
  { role: 'FARMER', label: 'Farmer', description: 'Rent equipment', icon: UserIcon },
  { role: 'OWNER', label: 'Owner', description: 'List fleet (approval)', icon: Tractor },
  { role: 'OPERATOR', label: 'Operator', description: 'Operate machines', icon: HardHat },
];

function parseInitialRole(raw: string | null): PublicRegistrableRole {
  if (raw === 'OWNER' || raw === 'OPERATOR' || raw === 'FARMER') {
    return raw;
  }
  return 'FARMER';
}

type RegisterField =
  | 'fullName'
  | 'email'
  | 'phone'
  | 'password'
  | 'confirmPassword'
  | 'village'
  | 'district'
  | 'licenseNumber'
  | 'businessName'
  | 'businessAddress'
  | 'serviceArea';

export function RegisterPage() {
  const { register, isLoading, isMockMode } = useAuth();
  const { toast } = useToastContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [role, setRole] = useState<PublicRegistrableRole>(() =>
    parseInitialRole(searchParams.get('role'))
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Farmer / shared location fields
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');

  // Operator fields
  const [licenseNumber, setLicenseNumber] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [skills, setSkills] = useState('');

  // Owner fields
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [gstOrRegNumber, setGstOrRegNumber] = useState('');

  const [errors, setErrors] = useState<ValidationErrors<RegisterField>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'FARMER' || paramRole === 'OWNER' || paramRole === 'OPERATOR') {
      setRole(paramRole);
    }
  }, [searchParams]);

  const validate = (): ValidationErrors<RegisterField> => {
    const next: ValidationErrors<RegisterField> = {};

    if (fullName.trim().length < 2) {
      next.fullName = 'Enter your full name.';
    }
    if (!isValidEmail(email)) {
      next.email = 'Enter a valid email address.';
    }
    if (!isValidPhone(phone)) {
      next.phone = 'Enter a valid 10–13 digit phone number.';
    }
    if (!isStrongEnoughPassword(password)) {
      next.password = 'Password must be between 8 and 128 characters.';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
    }

    if (role === 'FARMER') {
      if (!village.trim()) next.village = 'Enter your village.';
      if (!district.trim()) next.district = 'Enter your district.';
    }

    if (role === 'OPERATOR') {
      if (!licenseNumber.trim()) next.licenseNumber = 'Enter your driving/operator license number.';
    }

    if (role === 'OWNER') {
      if (!businessName.trim()) next.businessName = 'Enter your rental business name.';
      if (!businessAddress.trim()) next.businessAddress = 'Enter your business yard or office address.';
      if (!serviceArea.trim()) next.serviceArea = 'Specify your service area.';
    }

    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      const result = await register({
        role,
        fullName,
        email,
        phone,
        password,
        confirmPassword,
        village,
        district,
        state: stateName,
        licenseNumber: role === 'OPERATOR' ? licenseNumber : undefined,
        experienceYears:
          role === 'OPERATOR' && experienceYears ? Number(experienceYears) : undefined,
        skills: role === 'OPERATOR' ? skills : undefined,
        businessName: role === 'OWNER' ? businessName : undefined,
        businessAddress: role === 'OWNER' ? businessAddress : undefined,
        serviceArea: role === 'OWNER' ? serviceArea : undefined,
        gstOrRegNumber: role === 'OWNER' ? gstOrRegNumber : undefined,
      });

      toast.success(
        result.pendingApproval ? 'Registration pending approval' : 'Registration successful',
        result.submittedToBackend
          ? 'Please sign in with your registered credentials.'
          : 'Saved locally without creating a session. Redirecting to Login.'
      );

      // Always redirect to Login after registration — NEVER auto-open a dashboard.
      navigate(`/login?role=${role}&registered=true`, {
        replace: true,
        state: {
          registered: true,
          pendingApproval: result.pendingApproval,
          registeredRole: role,
          registrationMessage: result.message,
        },
      });
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.errors) {
        setErrors((prev) => ({ ...prev, ...(apiErr.errors as ValidationErrors<RegisterField>) }));
      }
      setFormError(apiErr.message || 'Registration failed. Please review your details.');
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register as a Farmer, Owner, or Operator, then sign in with your credentials."
      footer={
        <div className="space-y-2">
          <p>
            Already registered?{' '}
            <Link
              to={`/login?role=${role}`}
              className="font-semibold text-agri-700 hover:text-agri-800"
            >
              Login
            </Link>
          </p>
          <p>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-agri-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to role selection
            </Link>
          </p>
        </div>
      }
    >
      {isMockMode && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Backend not connected: registration stores your pending request locally with the
            selected role (no password is saved in the browser and no session is created). Admin
            accounts cannot be self-registered.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Role selector — Farmer / Owner / Operator ONLY */}
        <div>
          <span className="label-base">Selected registration role</span>
          <div className="grid grid-cols-3 gap-2">
            {REGISTRABLE_ROLES.map(({ role: optionRole, label, description, icon: Icon }) => {
              const selected = role === optionRole;
              return (
                <button
                  key={optionRole}
                  type="button"
                  onClick={() => {
                    setRole(optionRole);
                    setErrors({});
                  }}
                  aria-pressed={selected}
                  className={cn(
                    'flex flex-col items-center rounded-lg border p-2.5 text-center transition-colors',
                    selected
                      ? 'border-agri-700 bg-agri-50 text-agri-900 ring-1 ring-agri-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  <Icon
                    className={cn('mb-1 h-4 w-4', selected ? 'text-agri-700' : 'text-slate-400')}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold">{label}</span>
                  <span className="text-[10px] text-slate-500">{description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <FormInput
          label="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Enter full name"
          error={errors.fullName}
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            error={errors.email}
            required
          />
          <FormInput
            label="Phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91-98..."
            error={errors.phone}
            required
          />
        </div>

        {role === 'FARMER' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Village"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Village name"
              error={errors.village}
              required
            />
            <FormInput
              label="District"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="District name"
              error={errors.district}
              required
            />
          </div>
        )}

        {role === 'OPERATOR' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormInput
                label="License Number"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="e.g. GJ-..."
                error={errors.licenseNumber}
                required
              />
              <FormInput
                label="Experience (Years)"
                type="number"
                min="0"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
            <FormInput
              label="Machine Skills"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="Tractor, Rotavator, Harvester"
              helperText="Comma-separated list of machines you can operate."
            />
          </div>
        )}

        {role === 'OWNER' && (
          <div className="space-y-3">
            <FormInput
              label="Rental Business Name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Agro Rentals"
              error={errors.businessName}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormInput
                label="Service Area"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                placeholder="Districts / towns covered"
                error={errors.serviceArea}
                required
              />
              <FormInput
                label="Registration / GST (optional)"
                value={gstOrRegNumber}
                onChange={(e) => setGstOrRegNumber(e.target.value)}
                placeholder="Optional ID"
              />
            </div>
            <FormInput
              label="Business Address"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Yard or office address"
              error={errors.businessAddress}
              required
            />
          </div>
        )}

        {role !== 'FARMER' && (
          <FormInput
            label="State (optional)"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            placeholder="State"
          />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormInput
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 8 characters"
            error={errors.password}
            required
            rightAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="rounded p-1 hover:bg-slate-100"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <FormInput
            label="Confirm Password"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            error={errors.confirmPassword}
            required
          />
        </div>

        <button type="submit" disabled={isLoading} className="btn-primary w-full py-2.5">
          {isLoading
            ? 'Submitting...'
            : role === 'OWNER'
              ? 'Submit Owner Application'
              : 'Create Account'}
        </button>
      </form>
    </AuthLayout>
  );
}
