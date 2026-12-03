-- Help Centre, FAQ and policy content (admin-managed, public read of published only).
create table if not exists public.help_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null default 'general',
  title text not null,
  summary text not null default '',
  body text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  sort_order int not null default 0
);
create index if not exists help_articles_category_idx on public.help_articles (category);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'general',
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

alter table public.help_articles enable row level security;
alter table public.faqs enable row level security;

drop policy if exists help_articles_read on public.help_articles;
create policy help_articles_read on public.help_articles for select to anon, authenticated
  using (status = 'published' or public.current_profile_role() in ('owner','manager'));
drop policy if exists help_articles_manage on public.help_articles;
create policy help_articles_manage on public.help_articles for all to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

drop policy if exists faqs_read on public.faqs;
create policy faqs_read on public.faqs for select to anon, authenticated using (is_active or public.current_profile_role() in ('owner','manager'));
drop policy if exists faqs_manage on public.faqs;
create policy faqs_manage on public.faqs for all to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

grant select on public.help_articles, public.faqs to anon, authenticated;
grant select, insert, update, delete on public.help_articles, public.faqs to authenticated;

-- ---------------------------------------------------------------------------
-- Seed content
-- ---------------------------------------------------------------------------
insert into public.help_articles (slug, category, title, summary, body, status, published_at, sort_order) values
('how-to-order','ordering','How to order a product on OREMITECH','Step-by-step ordering journey.',$b$## Before you start
Browse or search for the product you need. OREMITECH lists laptops, desktops, monitors, tablets, phones, printers, cameras, storage and accessories with clear specifications and KSh pricing.

## Place your order
1. Open the product page and review the specifications, condition, availability and warranty information.
2. Select your county and delivery area to see the delivery options that apply to you.
3. Add the product to your cart.
4. Open the cart, adjust quantities if needed, and review the totals.
5. Proceed to checkout and enter your name, phone, email and delivery details.
6. Review the order summary and the payment instructions shown.
7. Submit the order.
8. You receive an order number and confirmation.

## What happens next
Submitting an order does not mean it is paid. OREMITECH confirms availability and the next steps where required. You can follow progress on the order tracking page or in My Account.$b$,'published',now(),1),
('how-to-search','ordering','How to search for laptops and electronics','Find products quickly.',$b$Use the search bar at the top of the page. Type a brand, model or keyword such as "HP EliteBook", "i5 laptop" or "monitor".

Search looks across product names, brands, categories and specifications. If you cannot find an exact match, try a shorter keyword or browse the category pages. You can also request a product that is not listed using the Product Request form.$b$,'published',now(),2),
('categories-filters','ordering','How to use categories and filters','Narrow down the catalogue.',$b$Open Shop and choose a category such as Laptops, Desktops or Accessories. Categories group similar products so you can compare them.

Use the filters to narrow results by brand, price range, condition and availability. Sort by price, newest or featured. The result count updates to show how many products match. Only products that are currently published and available are shown.$b$,'published',now(),3),
('compare-products','ordering','How to compare different laptops and products','Compare specifications side by side.',$b$On any product card or product page, choose Compare. Add up to four products, then open the Compare page.

The comparison shows price, processor, memory, storage, display, graphics, condition and warranty side by side. This helps you decide which device fits your needs and budget. Comparison uses only the specifications recorded for each product.$b$,'published',now(),4),
('add-to-cart','ordering','How to add products to your shopping cart','Build your order.',$b$Open a product and select Add to Cart, or use the cart action on a product card. The cart badge updates to show the number of items.

You can add several products and quantities. The cart keeps your items while you browse the site. Prices and availability are rechecked before you complete the order.$b$,'published',now(),5),
('update-cart','ordering','How to update quantities or remove products','Manage your cart.',$b$Open the cart page. For each item you can increase or decrease the quantity, or remove it.

The subtotal, any discount and the total update immediately. Delivery charges are confirmed for your location at checkout. You cannot order more units than are available; if a quantity is too high, reduce it or contact us.$b$,'published',now(),6),
('guest-checkout','ordering','How to place an order as a guest','No account required.',$b$You can place an order without creating an account. At checkout, enter your name, phone number, email and delivery details.

Creating an account is optional but useful: it lets you see order history, track orders without re-entering your phone, save addresses and manage returns. Guest orders can still be tracked with the order number and phone number used at checkout.$b$,'published',now(),7),
('create-account','account','How to create an OREMITECH customer account','Register in a few steps.',$b$Select Register, enter your name, email and phone, and choose a password. Confirm your email if prompted, then sign in.

Your account holds your profile, saved addresses, order history, wishlist, reviews, returns and notifications. You can update your details at any time in My Account.$b$,'published',now(),8),
('unavailable-product','ordering','How to order a product that is currently unavailable','What to do when stock is out.',$b$If a product shows as out of stock, you cannot add it to the cart until it is available again. Availability is shown on the product page and is based on actual stock.

You can submit a Product Request with the model and specifications you want. OREMITECH will confirm whether the item can be sourced and the expected timing before you pay.$b$,'published',now(),9),
('request-product','ordering','How to request a product not listed','Tell us what you need.',$b$Use the Product Request form and describe the product, specifications and budget. Include a model number if you have one.

The request reaches the OREMITECH team, who will confirm availability, price and timing. A request is an enquiry, not an order, and no payment is taken.$b$,'published',now(),10),
('bulk-quotations','ordering','Bulk and corporate orders','For businesses and institutions.',$b$Use the Bulk and Corporate Orders form to request a quotation for multiple units. Include the products, quantities, delivery location and any required specifications.

OREMITECH will respond with availability and a quotation. Bulk pricing and delivery are confirmed in writing before any payment. Government and institutional purchase requirements can be discussed with the team.$b$,'published',now(),11),
('after-order','payments','What happens after placing an order?','From submission to fulfilment.',$b$After you submit, OREMITECH reviews the order and confirms availability. Where a product requires supplier confirmation, the order is marked accordingly.

You receive an order number immediately. Payment is only marked as received once it has been verified. OREMITECH then prepares the order and updates its status, which you can see in order tracking.$b$,'published',now(),12),
('order-received','payments','How do I know my order was received?','Confirmation and tracking.',$b$You see an order confirmation with your order number as soon as the order is submitted. The same order appears in My Account if you are signed in.

To track a guest order, use the order number and the phone number you entered at checkout on the Track Order page. The timeline shows the actual status recorded by OREMITECH.$b$,'published',now(),13),
('confirm-payment','payments','How do I confirm my payment?','Payment verification.',$b$Payment methods that are configured are shown at checkout. Follow the instructions displayed there and keep your transaction reference.

An order is not marked paid until OREMITECH verifies the payment. If you have paid but the status is not updated, contact support with your order number and payment reference so the team can confirm it.$b$,'published',now(),14),
('payment-unsuccessful','payments','What if payment is unsuccessful?','Retry safely.',$b$If a payment attempt fails, the order is not marked as paid and no fulfilment begins. You can retry using the configured method or contact support.

Never send money using a method that is not shown at checkout. If you believe you were charged but the order is unpaid, contact OREMITECH with the reference so it can be investigated.$b$,'published',now(),15),
('change-order','payments','Can I change an order after submitting?','Request a change.',$b$Contact OREMITECH as soon as possible with your order number and the change you need. Changes are possible only before the order is prepared or dispatched.

Once an order has been dispatched it cannot be changed; a return or support request may be needed instead. OREMITECH will confirm what is possible for your order.$b$,'published',now(),16),
('cancel-order','payments','Can I cancel an order?','Cancellation.',$b$Contact OREMITECH with your order number to request cancellation. If the order has not been prepared, it can usually be cancelled.

If stock has already been committed or the order dispatched, cancellation may not be possible and the returns process applies. Any confirmed payment is handled according to the refund process; a refund is not automatic.$b$,'published',now(),17),
('product-unavailable','payments','What if a product becomes unavailable?','Out of stock after ordering.',$b$If a product becomes unavailable after you order, OREMITECH contacts you using the details provided. Options may include a replacement, a similar product or a refund where a payment was made.

You are not charged for an item that cannot be supplied. Any refund follows the refund process and is confirmed by OREMITECH; it is not marked complete until payment is verified.$b$,'published',now(),18),
('contact-about-order','payments','How do I contact OREMITECH about my order?','Support.',$b$Use the Contact page for phone, email and WhatsApp, and include your order number. For order-specific help, the order number and the phone number used at checkout let the team find your order quickly.

Support can explain the current status, help with payment verification, and advise on changes, cancellation or returns.$b$,'published',now(),19),
('how-delivery-works','delivery','How OREMITECH delivery works','Delivery overview.',$b$Delivery is arranged after OREMITECH confirms your order. The available delivery options and any charges for your location are shown at checkout before you pay.

Where delivery has not been configured for an area, OREMITECH confirms the arrangements with you before payment. OREMITECH does not promise free or same-day delivery unless it is explicitly configured and confirmed for your order.$b$,'published',now(),20),
('select-county','delivery','How to select your county and area','Kenya delivery location.',$b$At checkout and on product pages, select your county from the list of 47 Kenyan counties, then enter your town or area and detailed delivery instructions.

The county and area let OREMITECH determine the delivery options that apply. If your area is not covered, the team will confirm alternatives before you pay.$b$,'published',now(),21),
('delivery-charges','delivery','How delivery charges are determined','Transparent fees.',$b$Any delivery fee is calculated for your selected location and shown at checkout before payment. The final total includes the delivery fee where one applies.

If no fee is configured for your area, OREMITECH confirms the cost with you before payment. OREMITECH does not invent delivery fees or coverage.$b$,'published',now(),22),
('delivery-instructions','delivery','How to provide accurate delivery instructions','Help us deliver correctly.',$b$Enter your county, town or area, building or house number, and any landmark or instructions that help the rider find you. Include a working phone number.

Accurate details reduce delays. If anything changes after ordering, contact OREMITECH with your order number so the delivery information can be updated where possible.$b$,'published',now(),23),
('follow-up-order','delivery','How to follow up on an order','Tracking and support.',$b$Use the Track Order page with your order number and phone number, or open My Account if you are signed in. The timeline shows the latest recorded status.

For anything not shown, contact OREMITECH with your order number. The team can confirm the current stage and expected next steps.$b$,'published',now(),24),
('delayed-delivery','delivery','What if a delivery is delayed?','Delays.',$b$If a delivery is delayed, contact OREMITECH with your order number. The team will check with the courier and confirm the revised timing.

Delivery timing depends on location and courier availability. OREMITECH communicates delays rather than leaving you without information.$b$,'published',now(),25),
('receive-product','delivery','What to do when you receive your product','Check on arrival.',$b$When the product arrives, check the model, specifications, condition and accessories against the listing before accepting it. Note any visible damage on the delivery document where possible.

If something is wrong, report it promptly with your order number and photographs. Do not use a damaged or incorrect product before contacting OREMITECH.$b$,'published',now(),26),
('damaged-incorrect','delivery','How to report a damaged or incorrect delivery','Wrong or damaged item.',$b$Contact OREMITECH with your order number, the product involved and clear photographs of the item, packaging and any damage. Describe what is wrong.

OREMITECH reviews the report and confirms the remedy, which may include replacement or refund where appropriate. Keep the packaging and accessories until the issue is resolved.$b$,'published',now(),27),
('returns-policy','returns','OREMITECH returns policy','Our returns approach.',$b$OREMITECH accepts change-of-mind return requests within 7 calendar days of delivery, subject to eligibility. The product must meet the published eligibility requirements and include the supplied accessories and components. Opening packaging for inspection does not automatically disqualify a return.

Defective, wrong or damaged products are handled under the Kenya Consumer Protection Act, 2012 and the applicable warranty. Substantial use, customer damage or missing components may affect eligibility. This policy does not replace your statutory rights. Refund timing is an estimate of 5 to 10 business days after authorisation and depends on the payment provider.$b$,'published',now(),28),
('request-return','returns','How to request a return','Start a return.',$b$Open My Account, go to Returns and Refunds, select the delivered order, choose the product and quantity, pick a reason and describe the issue. You can add photographs.

Submit the request to receive a reference such as RET-2026-00001. OREMITECH reviews it and updates the status, which you can follow in the same area. Do not send the product back until OREMITECH issues return instructions.$b$,'published',now(),29),
('report-faulty','returns','How to report a faulty product','Defects.',$b$Report the fault through the Returns Centre with your order number, the product, a description of the fault and photographs or video if available.

OREMITECH assesses the report and may arrange inspection, repair, replacement or refund according to the warranty and applicable law. There is no arbitrary reporting deadline that removes your statutory rights.$b$,'published',now(),30),
('refund-process','returns','How refund requests are handled','Refunds.',$b$When a refund is approved, OREMITECH authorises it and records the payment method and amount. A refund is not completed until the payment is confirmed with a transaction reference.

Refunds are made using the original payment method where possible, or an agreed verified method for cash-on-delivery orders. The operational target is 5 to 10 business days after authorisation, but this is an estimate and depends on the provider. OREMITECH never marks a refund complete before payment is confirmed.$b$,'published',now(),31),
('warranty-claims','returns','How warranty claims work','Warranty process.',$b$Submit a warranty claim from the Returns Centre with your order, product, serial number, warranty type and a description of the problem. Add evidence where possible.

OREMITECH reviews the claim, may assign a technician, and records repair progress and the resolution. Warranty terms depend on the product and provider; the team confirms what is covered before any repair is approved.$b$,'published',now(),32),
('info-needed-problem','returns','Information needed when reporting a problem','Prepare your report.',$b$Have your order number, the product name and model, the serial number if available, a clear description of the problem, and photographs or video showing the issue and packaging.

The more precise the information, the faster OREMITECH can assess the case and tell you the next steps.$b$,'published',now(),33),
('not-as-described','returns','Product received in a different condition','Not as described.',$b$If the product differs materially from its listing, report it with photographs and a description of the difference. OREMITECH reviews the report against the listing.

Where the description was misleading or the item is defective, OREMITECH provides an appropriate remedy under the applicable law and warranty. Keep the item and packaging until the case is resolved.$b$,'published',now(),34),
('choose-laptop','guides','How to choose the right laptop','A practical buying guide.',$b$Start with how you will use the laptop: study, office work, programming, design or gaming. Set a budget, then prioritise processor, memory, storage and display.

For most users, an Intel Core i5 or equivalent, 8GB to 16GB of memory and a solid-state drive give a good balance. Students may prioritise portability and battery; creators need stronger graphics and more memory. Check the condition and warranty before buying, especially for refurbished units.$b$,'published',now(),35),
('intel-i3-i5-i7-i9','guides','Intel Core i3 vs i5 vs i7 vs i9','Understanding the tiers.',$b$Intel Core i3 is suited to basic tasks such as browsing and office work. Core i5 is the balanced choice for most home and business users. Core i7 targets demanding multitasking and heavier workloads. Core i9 is for high-end performance.

The tier is only part of the picture: a newer i5 can outperform an older i7. Compare the generation and the specific model, not just the i-number.$b$,'published',now(),36),
('intel-generations','guides','Understanding Intel processor generations','What the generation means.',$b$The generation indicates when a processor family was released. Newer generations generally offer better performance and efficiency at the same tier.

When comparing, look for the generation and model number together. A recent Core i5 is often a better everyday choice than an older Core i7 for the same price.$b$,'published',now(),37),
('ram-guide','guides','How much RAM do you need?','Memory explained.',$b$8GB is a practical minimum for smooth everyday use. 16GB suits multitasking, programming and moderate creative work. 32GB or more helps with heavy video editing, virtual machines and large datasets.

More memory helps when you run many applications at once. It does not replace a good processor or a solid-state drive.$b$,'published',now(),38),
('ssd-vs-hdd','guides','SSD vs HDD','Storage types.',$b$A solid-state drive (SSD) is much faster for booting, loading applications and opening files. A hard disk drive (HDD) offers more storage for less money but is slower.

For most laptops, an SSD makes the biggest difference to everyday speed. Some users pair a smaller SSD with an HDD for bulk storage.$b$,'published',now(),39),
('student-laptop','guides','Which laptop is best for students?','Study-friendly choices.',$b$Students usually benefit from a portable laptop with good battery life, a comfortable keyboard and enough memory for research, documents and video calls.

A Core i5 or equivalent, 8GB to 16GB of memory and an SSD is a sensible target. Check the weight and warranty, and consider refurbished business laptops for value if the condition is clearly described.$b$,'published',now(),40),
('programming-laptop','guides','Choosing a laptop for programming','For developers.',$b$Programming benefits from more memory (16GB or more), a fast SSD, a comfortable keyboard and a clear display. A recent Core i5 or i7 is a good base.

If you run containers, virtual machines or large builds, consider 32GB of memory and a stronger processor. Portability matters if you carry the laptop daily.$b$,'published',now(),41),
('business-laptop','guides','Choosing a laptop for business','Office and productivity.',$b$Business laptops should be reliable, secure and comfortable for long working hours. A Core i5, 8GB to 16GB of memory and an SSD covers most office tasks.

Look for a good keyboard, clear display, warranty and the ports you need. Refurbished business-class laptops can offer strong value when the condition is disclosed.$b$,'published',now(),42),
('design-video-laptop','guides','Graphic design and video editing','Creative workloads.',$b$Design and video work need strong processors, plenty of memory (16GB to 32GB or more), fast storage and capable graphics. A dedicated GPU helps with rendering and effects.

Colour-accurate displays matter for design. Check the software requirements for your workflow and prioritise memory and graphics accordingly.$b$,'published',now(),43),
('dedicated-integrated-graphics','guides','Dedicated vs integrated graphics','Graphics explained.',$b$Integrated graphics share the processor and suit everyday tasks. Dedicated graphics have their own memory and are better for gaming, 3D work and video editing.

For general office and study use, integrated graphics are usually enough. For creative or gaming workloads, a dedicated GPU is preferable.$b$,'published',now(),44),
('refurbished-checklist','guides','What to check before buying refurbished','Refurbished buying tips.',$b$Confirm the disclosed condition, battery health, screen condition and any cosmetic wear. Check that the specifications match the listing and that the warranty is clear.

Refurbished does not mean defective. Normal disclosed wear is different from an undisclosed fault. Report any material difference from the description so OREMITECH can review it.$b$,'published',now(),45),
('condition-and-specs','guides','Understanding laptop condition and specifications','Read the listing.',$b$Condition describes the physical state, such as new, open-box or refurbished, and any wear. Specifications describe the processor, memory, storage, display and graphics.

Read both carefully and compare them with what you need. If anything is unclear, contact OREMITECH before ordering so the team can confirm the details.$b$,'published',now(),46),
('receiving-laptop','guides','What to check when receiving a laptop','On arrival.',$b$Inspect the laptop for damage, confirm the model and specifications, check the screen, keyboard, ports and battery, and confirm the accessories are included.

Keep the packaging until you are satisfied. Report any problem promptly with photographs and your order number so OREMITECH can assist.$b$,'published',now(),47),
('sign-in','account','How to sign in','Access your account.',$b$Select Sign In and enter the email and password you registered with. If you are on a new device, confirm your email if prompted.

Once signed in, My Account shows your profile, addresses, orders, wishlist, reviews, returns and notifications.$b$,'published',now(),48),
('reset-password','account','How to reset a password','Forgotten password.',$b$On the sign-in page, choose Forgot Password and enter your registered email. Follow the reset link sent to that email to set a new password.

For security, OREMITECH cannot read your password. If you no longer have access to the email, contact support.$b$,'published',now(),49),
('update-details','account','How to update account details','Profile and security.',$b$Open My Account and go to Personal Information to update your name and phone. Use the Password and Security tab to change your password.

Keep your phone number current so OREMITECH can reach you about orders and delivery.$b$,'published',now(),50),
('saved-addresses','account','How to manage saved addresses','Delivery addresses.',$b$In My Account, open Saved Addresses to add, edit or remove an address, and set a default. Include county, town, area and delivery instructions.

Saved addresses speed up checkout. You can still enter a different address for a specific order at checkout.$b$,'published',now(),51),
('order-history','account','How to view order history','Your orders.',$b$Open My Account and go to My Orders. You can filter by status, search by order number and open an order for details.

Each order shows its items, totals, delivery information and status history. Guest orders can be tracked with the order number and phone number.$b$,'published',now(),52),
('track-order','account','How to track an order','Follow progress.',$b$Signed-in customers can open an order from My Account to see the full timeline without re-entering a phone number. Guests use the Track Order page with the order number and phone number.

The timeline reflects the actual status recorded by OREMITECH, including packed, dispatched and delivered stages.$b$,'published',now(),53),
('wishlist','account','How to manage a wishlist','Save products.',$b$Select the heart on a product to add it to your wishlist. Open Wishlist to view saved items, move them to the cart or remove them.

Your wishlist is available in My Account when signed in. It does not reserve stock; availability is confirmed when you order.$b$,'published',now(),54),
('contact-support','account','How to contact customer support','Get help.',$b$Use the Contact page for phone, email and WhatsApp. Include your order number and a clear description of the issue so the team can help quickly.

Support hours and contact details are listed on the Contact page. For order-specific issues, the order number is the fastest way to get help.$b$,'published',now(),55),
('product-question-report','account','How to report incorrect product information','Product questions and reports.',$b$On a product page, use the report option to flag incorrect specifications, images, price or availability. You can also use the Report a Product form.

Include the product name and what is wrong. OREMITECH reviews reports and corrects listings where needed. Genuine reports improve the catalogue for everyone.$b$,'published',now(),56),
('about-oremitech','policy','About OREMITECH','Who we are.',$b$OREMITECH SOLUTIONS is an electronics business serving customers in Kenya. We offer laptops, desktops, monitors, tablets, phones, printers, cameras, storage and accessories through our website.

Our focus is clear specifications, transparent KSh pricing and reliable order support. We aim to help customers make informed choices with practical buying guides and honest product information.

Website: https://oremitech.co.ke
Email: oremitechsolutions@gmail.com
Phone: 0143198930

Company registration details are being finalised and will be published here once confirmed.$b$,'published',now(),57),
('contact-us','policy','Contact Us','Reach OREMITECH.',$b$Email: oremitechsolutions@gmail.com
Phone: 0143198930
Website: https://oremitech.co.ke

For order help, include your order number. For product questions, include the product name and model. Our team responds during business hours and will confirm the next steps for your enquiry.$b$,'published',now(),58),
('delivery-information','policy','Delivery Information','How delivery works.',$b$Delivery is arranged after OREMITECH confirms your order. Select your county from the 47 Kenyan counties and enter your town or area at checkout to see the options that apply.

Any delivery fee is shown before payment. Where delivery has not been configured for an area, OREMITECH confirms the arrangements before you pay. We do not promise free or same-day delivery unless explicitly confirmed for your order. This page requires owner confirmation of final coverage and fees.$b$,'published',now(),59),
('returns-and-refunds','policy','Returns and Refunds','Our returns approach.',$b$Change-of-mind return requests are accepted within 7 calendar days of delivery, subject to eligibility and inclusion of supplied accessories. Opening packaging for inspection does not automatically disqualify a return.

Defective, wrong or damaged products are handled under the Kenya Consumer Protection Act, 2012 and the applicable warranty. Refund timing is an estimate of 5 to 10 business days after authorisation and depends on the payment provider. This policy does not replace statutory rights and requires owner legal review before final publication.$b$,'published',now(),60),
('warranty-information','policy','Warranty Information','Warranty overview.',$b$Warranty coverage depends on the product and provider and is confirmed on the product page and at purchase. Submit warranty claims through the Returns Centre with your order, product, serial number and a description of the problem.

OREMITECH reviews each claim and records the assessment and resolution. Final warranty durations and terms require owner confirmation and will be published here once approved.$b$,'published',now(),61),
('privacy-policy','policy','Privacy Policy','How we handle data.',$b$OREMITECH collects the information you provide when ordering or creating an account, such as your name, phone, email and delivery details, to process orders and provide support.

We use this information to fulfil orders, communicate about them and improve our service. We do not sell your personal data. You may request access or correction of your information by contacting us. This draft requires legal review before final publication.$b$,'published',now(),62),
('terms-and-conditions','policy','Terms and Conditions','Using our website.',$b$By using the OREMITECH website and placing an order, you agree to provide accurate information and to review the order details before submitting.

Prices, availability and delivery options are confirmed at checkout and, where required, by OREMITECH before payment. Submitting an order does not mark it as paid. These terms are a draft and require legal review and owner approval before final publication.$b$,'published',now(),63),
('help-centre','policy','Help Centre','Find help and answers.',$b$Browse the Help Centre by topic, search for an article, or visit the Frequently Asked Questions page for quick answers.

Topics include ordering, payments, delivery, returns and refunds, warranty, buying guides and accounts. If you cannot find an answer, contact OREMITECH with your order number and question.$b$,'published',now(),64)
on conflict (slug) do nothing;

insert into public.faqs (category, question, answer, sort_order) values
('ordering','How do I place an order?','Browse or search, open the product, check the details, add it to the cart, then proceed to checkout and enter your contact and delivery information. Submit the order to receive an order number.',1),
('ordering','Can I order without an account?','Yes. Guest checkout is available. You only need your name, phone, email and delivery details. Creating an account is optional.',2),
('ordering','How do I request a product that is not listed?','Use the Product Request form and describe the product, specifications and budget. The team will confirm availability and price.',3),
('products','Do you sell refurbished laptops?','Yes, where listed. The condition is disclosed on the product page. Check the condition, specifications and warranty before ordering.',1),
('products','How do I compare products?','Use Compare on a product card or page, add up to four products, and open the Compare page to see specifications side by side.',2),
('products','What if a product is out of stock?','You cannot order it until it is available. Submit a Product Request and the team will confirm whether it can be sourced.',3),
('payments','Which payment methods can I use?','Only the methods configured and shown at checkout are available. An order is not marked paid until payment is verified.',1),
('payments','What happens after I order?','OREMITECH confirms availability and next steps. You receive an order number and can track progress. Submitting an order does not mean it is paid.',2),
('payments','Can I change or cancel an order?','Contact OREMITECH with your order number as soon as possible. Changes and cancellation depend on whether the order has been prepared or dispatched.',3),
('delivery','Do you deliver nationwide?','Select your county at checkout to see the options that apply. Where delivery is not configured, OREMITECH confirms arrangements before payment.',1),
('delivery','How are delivery charges calculated?','Any fee is shown at checkout for your location before you pay. If none is configured, OREMITECH confirms the cost with you.',2),
('delivery','How do I track my order?','Use the Track Order page with your order number and phone number, or open the order in My Account if signed in.',3),
('returns','What is the return window?','Change-of-mind requests are accepted within 7 calendar days of delivery, subject to eligibility. Defective or wrong items are handled under the Consumer Protection Act and warranty.',1),
('returns','How do I request a return?','Open My Account, go to Returns and Refunds, select the order and item, choose a reason and submit. You receive a reference and can follow the status.',2),
('returns','How long do refunds take?','The operational target is 5 to 10 business days after authorisation, depending on the payment provider. A refund is not marked complete until payment is confirmed.',3),
('warranty','How do warranty claims work?','Submit a claim from the Returns Centre with the product, serial number and problem. OREMITECH reviews it and records the assessment and resolution.',1),
('warranty','What is covered by warranty?','Coverage depends on the product and provider and is confirmed on the product page and at purchase.',2),
('account','How do I reset my password?','Choose Forgot Password on the sign-in page, enter your registered email, and follow the reset link.',1),
('account','How do I save delivery addresses?','Open My Account, go to Saved Addresses, and add or edit an address with county, town and instructions.',2),
('business','Can I request a bulk quotation?','Yes. Use the Bulk and Corporate Orders form with products, quantities and delivery location. Pricing and delivery are confirmed in writing before payment.',1),
('general','How do I contact support?','Use the Contact page for phone, email and WhatsApp, and include your order number for order-specific help.',1),
('general','Is OREMITECH registered?','Company registration is being finalised. Details will be published on the About page once confirmed.',2)
on conflict do nothing;