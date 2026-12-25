# Turkish
### Ecza1.com En Uygun Fiyat Kombinasyon Bulucu
Bu eklenti, ecza1.com'da alacağınız ürünler için kargo ücreti ve satıcıların minimum sepet tutarı dahil en ucuz satıcı kombinasyonunu bulur.

## Kullanımı
1. Ürünün ilan listesi sayfasında **+ Listeye ekle** butonuna basın ve adedi seçin.
2. Aynı ürünün başka bir sayfası varsa (ör. "Puansız"), o sayfada **Listedeki bir ürünle aynı** seçeneğini kullanın ya da sağ alttaki listeden linkini yapıştırın. İki sayfadaki satıcılar tek ürün olarak değerlendirilir.
3. Sağ alttaki **Alınacaklar** listesinden **En uygun kombinasyonu bul** deyin ve en az miadı seçin. Fiyatlar o anda yeniden okunur.

En düşük satıcı puanı (8,5), miad (3 ay) ve satıcı başına kargo (130 TL) ayar sayfasından değiştirilebilir.

Kargo ücreti tahminidir; kesin tutar sepette, seçilen kargo firmasına göre belli olur. Tek satıcıdan 1.000 TL ve üzeri alımda kargo 0 TL sayılır; bu sınır ayarlardan değiştirilebilir. Ecza1'in kampanya sayfası sınırı doğruluyorsa "kesin", doğrulamıyorsa "tahmini" yazılır.

## Kurulumu
### Chrome
`chrome://extensions` sayfasında geliştirici modunu açıp **Paketlenmemiş öğe yükle** ile `chrome-extension` klasörünü seçin.

### Diğer Tarayıcılar
Chrome haricinde bir tarayıcı kullanıyorsanız bu eklentinin 1.0 sürümünü TamperMonkey eklentisi ile kullanabilirsiniz. Yukarıdaki kullanım 2.0 sürümü içindir. 
* Bunun için [buradaki linkten](https://www.tampermonkey.net/) TamperMonkey eklentisi indirin.
* Bu eklentiyi TamperMonkey ekranından içeriye aktarmanız gerekmektedir. Bunun için `https://korhanozbek44.github.io/scripts/ecza1TamperMonkey.js` linkini kopyalayıp aşağıdaki ekran görüntüsündeki gibi kutucuğa yapıştırarak `install` a tıklayıp kullanabilirsiniz.

![Monosnap Utilities 2024-09-14 23-18-01](https://github.com/user-attachments/assets/3fd4c87f-ccdb-4e16-b160-6f36d1373893)

## Testler
`node --test`
