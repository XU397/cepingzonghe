import styles from '../styles/InteractiveFields.module.css';
const terms =
  /^(40分钟|无法进入下一步|无法返回修改|18时30分前|18点30分前|18:30|全价成人票|半价儿童票|两张成人票|一张儿童票|至少|余票)$/;
export default function EmphasizedText({ text }) {
  return String(text)
    .split(
      /(40分钟|无法进入下一步|无法返回修改|18时30分前|18点30分前|18:30|全价成人票|半价儿童票|两张成人票|一张儿童票|至少|余票)/g
    )
    .map((part, i) =>
      terms.test(part) ? (
        <strong className={styles.important} key={i}>
          {part}
        </strong>
      ) : (
        part
      )
    );
}
