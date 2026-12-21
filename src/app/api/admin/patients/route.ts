import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApiUser } from '@/lib/api-auth';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(req: Request) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  try {
    if (!req.headers.get('content-type')?.startsWith('application/json')) return fail('طلب غير صالح', 415);
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) return fail('سجّل الدخول مجدداً', 401);
    if (user.app_metadata?.role !== 'admin') return fail('هذه العملية تتطلب صلاحية مدير مؤكدة', 403);
    const { patientId, password } = await req.json();
    if (typeof patientId !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(patientId) ||
        typeof password !== 'string' || password.length < 8 || password.length > 128) return fail('تحقق من المريض وكلمة المرور (٨ إلى ١٢٨ حرفاً)', 400);
    const db = createAdminClient();
    const { data: patient, error } = await db.from('patients').select('user_id').eq('id', patientId).maybeSingle<{ user_id: string | null }>();
    if (error) return fail('تعذر التحقق من حساب المريض', 500);
    if (!patient?.user_id) return fail('لا يوجد حساب دخول مرتبط بهذا المريض', 404);
    const { data: target, error: lookupError } = await db.auth.admin.getUserById(patient.user_id);
    if (lookupError || !target.user) return fail('تعذر العثور على حساب الدخول', 404);
    if (target.user.id === user.id || (target.user.app_metadata?.role ?? 'patient') !== 'patient' ||
        (target.user.user_metadata?.role ?? 'patient') !== 'patient') return fail('يمكن تغيير حسابات المرضى فقط', 403);
    const { error: updateError } = await db.auth.admin.updateUserById(target.user.id, { password });
    if (updateError) return fail('لم تُحفظ كلمة المرور. تحقق من قوة الكلمة وحاول مجدداً.', 400);
    return new Response(null, { status: 204 });
  } catch {
    return fail('تعذر تغيير كلمة المرور. حاول مجدداً.', 500);
  }
}

export async function POST(req: Request) {
  try {
    // إضافة مريض — للأدمن فقط
    const currentUser = await getApiUser(req);
    if (!currentUser) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
    }
    if (currentUser.role !== 'admin') {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 403 });
    }

    const body = await req.json();
    const {
      full_name,
      phone,
      email,
      date_of_birth,
      gender,
      address,
      medical_history,
      notes,
      treatment_type,
      diagnosis,
      password,
    } = body;

    if (!full_name || !phone) {
      return NextResponse.json({ error: 'الاسم ورقم الهاتف مطلوبان' }, { status: 400 });
    }

    const supabase = createAdminClient();

    let userId: string | null = null;

    if (email && password) {
      const { data: authData, error: authError } =
        await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name, role: 'patient' },
        });

      if (authError) {
        return NextResponse.json(
          { error: authError.message || 'فشل إنشاء حساب المريض' },
          { status: 400 }
        );
      }
      userId = authData.user.id;
    }

    const patientData: any = {
      full_name,
      phone,
      email: email || null,
      date_of_birth: date_of_birth || null,
      gender: gender || null,
      address: address || null,
      medical_history: medical_history || null,
      notes: notes || null,
      treatment_type: treatment_type || 'general',
      diagnosis: diagnosis || null,
      user_id: userId,
    };

    const { data: patient, error: insertError } = await supabase
      .from('patients')
      .insert(patientData)
      .select()
      .single();

    if (insertError) {
      if (userId) {
        await supabase.auth.admin.deleteUser(userId);
      }
      return NextResponse.json(
        { error: insertError.message || 'فشل إضافة المريض' },
        { status: 400 }
      );
    }

    return NextResponse.json(patient);
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || 'خطأ في الخادم' },
      { status: 500 }
    );
  }
}
