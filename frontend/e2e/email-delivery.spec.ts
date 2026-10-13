import {test,expect} from './fixtures';

test('unknown email delivery explains configuration uncertainty for signup, resend and recovery',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:null,configured:true,csrfToken:'a'.repeat(64)}}));
  for(const action of ['sign-up','resend-confirmation','reset-request'])await page.route(`**/auth/${action}`,r=>r.fulfill({json:{ok:true,emailDelivery:'unknown'}}));
  await page.goto('/register');await page.getByLabel('Email address').fill('test@example.test');await page.getByLabel(/^Password/).fill('Isolated-Password-9');
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  for(const action of ['signup','resend','recovery']){
    if(action==='resend')await page.getByRole('button',{name:'Resend confirmation email',exact:true}).click();
    if(action==='recovery'){
      await page.getByRole('button',{name:'Back to log in',exact:true}).click();await page.getByRole('button',{name:'Forgot password?'}).click();
      await page.getByRole('button',{name:'Send recovery link',exact:true}).click();
    }
    await expect(page.getByText('Email delivery is not configured or verified. Contact the platform team before expecting a message.')).toBeVisible();
    await expect(page.getByText(/spam or junk folder|check your inbox|link in your inbox/i)).toHaveCount(0);
    await expect(page.getByRole('link',{name:'Open local email inbox',exact:true})).toHaveCount(0);
  }
});

for(const mode of ['local','smtp'] as const){
  test(`${mode} signup explains the real email destination and offers confirmation resend`,async({page})=>{
    await page.route('**/api/session*',r=>r.fulfill({json:{user:null,configured:true,csrfToken:'a'.repeat(64)}}));
    await page.route('**/auth/sign-up',r=>r.fulfill({json:{ok:true,emailDelivery:mode,...(mode==='local'?{localInboxUrl:'http://127.0.0.1:54324'}:{})}}));
    await page.route('**/auth/resend-confirmation',r=>r.fulfill({json:{ok:true,emailDelivery:mode,...(mode==='local'?{localInboxUrl:'http://127.0.0.1:54324'}:{})}}));
    await page.goto('/register');
    await page.getByLabel('Email address').fill('test@example.test');await page.getByLabel(/^Password/).fill('Isolated-Password-9');
    await page.getByRole('button',{name:'Create account',exact:true}).click();
    if(mode==='local'){
      await expect(page.getByText(/not sent to your personal inbox/)).toBeVisible();
      await expect(page.getByRole('link',{name:'Open local email inbox',exact:true})).toHaveAttribute('href','http://127.0.0.1:54324');
    }else{
      await expect(page.getByText(/spam or junk folder/)).toBeVisible();
      await expect(page.getByRole('link',{name:'Open local email inbox',exact:true})).toHaveCount(0);
    }
    await page.getByRole('button',{name:'Resend confirmation email',exact:true}).click();
    await expect(page.getByText(/If your account is awaiting confirmation/)).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('failed confirmation resend does not claim a new link was sent',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:null,configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/auth/sign-up',r=>r.fulfill({json:{ok:true,emailDelivery:'smtp'}}));
  await page.route('**/auth/resend-confirmation',r=>r.fulfill({status:429,json:{detail:'Too many account requests. Wait a minute and try again.'}}));
  await page.goto('/register');await page.getByLabel('Email address').fill('test@example.test');await page.getByLabel(/^Password/).fill('Isolated-Password-9');
  await page.getByRole('button',{name:'Create account',exact:true}).click();await page.getByRole('button',{name:'Resend confirmation email',exact:true}).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Wait a minute');
  await expect(page.getByText(/If your account is awaiting confirmation/)).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Resend confirmation email',exact:true})).toBeEnabled();
});

test('an existing unconfirmed account can request another link from failed login',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:null,configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/auth/sign-in',r=>r.fulfill({status:400,json:{detail:'Sign-in failed. Check your email, password and confirmation, then retry.'}}));
  await page.route('**/auth/resend-confirmation',r=>r.fulfill({json:{ok:true,emailDelivery:'local',localInboxUrl:'http://127.0.0.1:54324'}}));
  await page.goto('/sign-in');await page.getByLabel('Email address').fill('pending@example.test');await page.getByLabel(/^Password/).fill('Isolated-Password-9');
  await page.getByRole('button',{name:'Log in',exact:true}).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('confirmation');
  await page.getByRole('button',{name:'Resend confirmation email',exact:true}).click();
  await expect(page.getByRole('link',{name:'Open local email inbox',exact:true})).toBeVisible();
  await expect(page.getByText(/If your account is awaiting confirmation/)).toBeVisible();
  await expect(page).toHaveURL(/sign-in/);
});
